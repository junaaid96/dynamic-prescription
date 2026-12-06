/**
 * Versioned localStorage migrations.
 *
 * v2 (≤ 1.0): rx.draft.v2, rx.history.v2, rx.templates.v2 with free-text
 * investigations and weight. v3: structured vitals, investigations list, dose
 * units/routes, allergy, Rx number … stored under *.v3 keys.
 *
 * Old keys are NEVER deleted or rewritten, so a failed or partial migration can
 * always be retried and nothing the doctor wrote is lost.
 */
import { newId } from './pad.model';
import {
  Investigation, Medicine, Prescription, RxTemplate, emptyInvestigation, emptyMedicine, emptyPatient, emptyRx, emptyVitals,
  DOSE_UNITS, ROUTES,
} from './rx.model';
import { readJson, writeJson } from './storage';

export const SCHEMA_KEY = 'rx.schema';
export const SCHEMA_VERSION = 3;

export const KEYS = {
  draft: 'rx.draft.v3',
  history: 'rx.history.v3',
  templates: 'rx.templates.v3',
  usage: 'rx.drugUsage.v2', // format unchanged
  pads: 'rx.pads.v2', // format unchanged; new fields are filled by createPad()
} as const;

const V2 = { draft: 'rx.draft.v2', history: 'rx.history.v2', templates: 'rx.templates.v2' } as const;

type Loose = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));

/** "CBC, RBS\nX-ray chest" → three list items. */
export function splitInvestigations(text: string): Investigation[] {
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const parts = lines.length === 1 ? lines[0].split(/\s*[,;]\s*/) : lines;
  return parts.map((p) => p.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean).map((name) => emptyInvestigation({ name }));
}

export function upgradeMedicine(x: unknown): Medicine {
  const m = (x ?? {}) as Loose;
  const unit = str(m['unit']);
  const route = str(m['route']);
  return emptyMedicine({
    id: str(m['id']) || newId('med'),
    name: str(m['name']),
    generic: str(m['generic']),
    qty: str(m['qty']),
    unit: (DOSE_UNITS as readonly string[]).includes(unit) ? (unit as Medicine['unit']) : '',
    route: (ROUTES as readonly string[]).includes(route) ? (route as Medicine['route']) : '',
    dose: str(m['dose']),
    timing: str(m['timing']),
    duration: str(m['duration']),
    chips: Array.isArray(m['chips']) ? (m['chips'] as unknown[]).map(str).filter(Boolean) : [],
    note: str(m['note']),
  });
}

function upgradeInvestigations(v: unknown): Investigation[] {
  if (typeof v === 'string') return splitInvestigations(v);
  if (Array.isArray(v)) {
    return v.map((i) => {
      const o = (i ?? {}) as Loose;
      return typeof i === 'string' ? emptyInvestigation({ name: i }) : emptyInvestigation({ id: str(o['id']) || newId('inv'), name: str(o['name']), instruction: str(o['instruction']) });
    }).filter((i) => i.name || i.instruction);
  }
  return [];
}

/** Turn any v2 or v3 prescription-shaped object into a complete v3 Prescription. */
export function upgradeRx(x: unknown): Prescription {
  const r = (x ?? {}) as Loose;
  const base = emptyRx();
  const p = (r['patient'] ?? {}) as Loose;
  const v = (r['vitals'] ?? {}) as Loose;
  const legacyWeight = str(p['weight']);
  const vitals = { ...emptyVitals() };
  for (const k of Object.keys(vitals) as (keyof typeof vitals)[]) {
    if (k === 'tempUnit') vitals.tempUnit = v['tempUnit'] === 'C' ? 'C' : 'F';
    else vitals[k] = str(v[k]);
  }
  if (!vitals.weightKg && legacyWeight) {
    const n = /\d+(?:[.,]\d+)?/.exec(legacyWeight)?.[0];
    vitals.weightKg = n ? n.replace(',', '.') : legacyWeight;
  }
  const sex = str(p['sex']);
  return {
    ...base,
    id: str(r['id']) || base.id,
    rxNo: str(r['rxNo']),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(r['date'])) ? str(r['date']) : base.date,
    patient: {
      ...emptyPatient(),
      name: str(p['name']), age: str(p['age']), dob: str(p['dob']), phone: str(p['phone']), id: str(p['id']),
      sex: sex === 'M' || sex === 'F' || sex === 'O' ? sex : '',
    },
    vitals,
    allergies: str(r['allergies']),
    nkda: r['nkda'] === true,
    complaints: str(r['complaints']),
    history: str(r['history']),
    examination: str(r['examination']),
    diagnosis: str(r['diagnosis']),
    investigations: upgradeInvestigations(r['investigations']),
    medicines: Array.isArray(r['medicines']) ? (r['medicines'] as unknown[]).map(upgradeMedicine) : [],
    advice: str(r['advice']),
    otherInstructions: str(r['otherInstructions']),
    followUp: str(r['followUp']),
    nextVisit: /^\d{4}-\d{2}-\d{2}$/.test(str(r['nextVisit'])) ? str(r['nextVisit']) : '',
    updatedAt: typeof r['updatedAt'] === 'number' ? (r['updatedAt'] as number) : Date.now(),
  };
}

export function upgradeTemplate(x: unknown): RxTemplate | null {
  const t = (x ?? {}) as Loose;
  if (!t['data'] || typeof t['data'] !== 'object') return null;
  const rx = upgradeRx(t['data']);
  return {
    id: str(t['id']) || newId('tpl'),
    name: str(t['name']) || 'Template',
    data: {
      complaints: rx.complaints, examination: rx.examination, investigations: rx.investigations, diagnosis: rx.diagnosis,
      medicines: rx.medicines, advice: rx.advice, otherInstructions: rx.otherInstructions,
    },
  };
}

/**
 * Run once at start-up. Copies v2 data forward into v3 keys (upgrading the
 * shape) only when the v3 key does not exist yet; v2 keys stay as a backup.
 */
export function runMigrations(): number {
  const from = readJson<number>(SCHEMA_KEY, 2);
  if (from >= SCHEMA_VERSION) return from;
  let ok = true;
  if (localStorage.getItem(KEYS.draft) == null) {
    const d = readJson<unknown>(V2.draft, null);
    if (d) ok = writeJson(KEYS.draft, upgradeRx(d)) && ok;
  }
  if (localStorage.getItem(KEYS.history) == null) {
    const h = readJson<unknown[]>(V2.history, []);
    if (Array.isArray(h) && h.length) ok = writeJson(KEYS.history, h.map(upgradeRx)) && ok;
  }
  if (localStorage.getItem(KEYS.templates) == null) {
    const t = readJson<unknown[]>(V2.templates, []);
    if (Array.isArray(t) && t.length) ok = writeJson(KEYS.templates, t.map(upgradeTemplate).filter(Boolean)) && ok;
  }
  // Only mark as migrated when every write succeeded; otherwise retry next start.
  if (ok) writeJson(SCHEMA_KEY, SCHEMA_VERSION);
  return ok ? SCHEMA_VERSION : from;
}
