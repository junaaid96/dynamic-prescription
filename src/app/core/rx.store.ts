import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { newId } from './pad.model';
import { KEYS, runMigrations, upgradeRx, upgradeTemplate } from './migrate';
import {
  Investigation, Medicine, Patient, Prescription, RxTemplate, STARTER_DRUGS, Vitals, emptyInvestigation, emptyMedicine,
  emptyRx, emptyVitals, isBlank,
} from './rx.model';
import { SettingsStore } from './settings.store';
import { readJson, writeJson } from './storage';

const HISTORY_LIMIT = 100;

export type TextField = 'complaints' | 'history' | 'examination' | 'diagnosis' | 'advice' | 'otherInstructions'
  | 'followUp' | 'date' | 'allergies' | 'nextVisit';

export type Usage = Record<string, { count: number; last: Partial<Omit<Medicine, 'id' | 'name'>> }>;

function loadList<T>(v3: string, v2: string, map: (x: unknown) => T | null): T[] {
  const cur = readJson<unknown[] | null>(v3, null);
  const src = Array.isArray(cur) ? cur : readJson<unknown[]>(v2, []);
  return (Array.isArray(src) ? src : []).map(map).filter((x): x is T => x != null);
}

/**
 * The prescription being written plus everything that makes the next one
 * faster: templates (order sets), recent prescriptions and learned medicines.
 */
@Injectable({ providedIn: 'root' })
export class RxStore {
  private readonly settings = inject(SettingsStore);
  private readonly schema = runMigrations();

  readonly rx = signal<Prescription>(this.loadDraft());
  readonly templates = signal<RxTemplate[]>(loadList(KEYS.templates, 'rx.templates.v2', upgradeTemplate));
  readonly history = signal<Prescription[]>(loadList(KEYS.history, 'rx.history.v2', upgradeRx));
  /** How often each medicine line was used, with its last dose so it can be pre-filled. */
  readonly usage = signal<Usage>(readJson(KEYS.usage, {}));
  readonly lastSaved = signal<number | null>(null);

  /** Favourites first (most used), then the starter list. */
  readonly drugSuggestions = computed(() => {
    const used = Object.entries(this.usage())
      .sort((a, b) => b[1].count - a[1].count)
      .map(([name]) => name);
    return [...new Set([...used, ...STARTER_DRUGS])];
  });
  readonly favourites = computed(() =>
    Object.entries(this.usage())
      .filter(([, u]) => u.count >= 2)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 8)
      .map(([name]) => name),
  );

  constructor() {
    if (!this.rx().rxNo) this.rx.update((rx) => ({ ...rx, rxNo: this.issueNo(rx.date) }));
    effect(() => {
      writeJson(KEYS.draft, this.rx());
      this.lastSaved.set(Date.now());
    });
    effect(() => writeJson(KEYS.templates, this.templates()));
    effect(() => writeJson(KEYS.history, this.history()));
    effect(() => writeJson(KEYS.usage, this.usage()));
  }

  get schemaVersion(): number {
    return this.schema;
  }

  private issueNo(date: string): string {
    return this.settings.issueRxNo(date, this.history().map((h) => h.rxNo));
  }

  private loadDraft(): Prescription {
    const d = readJson<unknown>(KEYS.draft, null) ?? readJson<unknown>('rx.draft.v2', null);
    return d && typeof d === 'object' ? upgradeRx(d) : emptyRx();
  }

  private touch(fn: (rx: Prescription) => Prescription): void {
    this.rx.update((rx) => ({ ...fn(rx), updatedAt: Date.now() }));
  }

  setField(field: TextField, value: string): void {
    this.touch((rx) => ({ ...rx, [field]: value }));
  }

  setNkda(value: boolean): void {
    this.touch((rx) => ({ ...rx, nkda: value, allergies: value ? '' : rx.allergies }));
  }

  setPatient<K extends keyof Patient>(key: K, value: Patient[K]): void {
    this.touch((rx) => ({ ...rx, patient: { ...rx.patient, [key]: value } }));
  }

  setVital<K extends keyof Vitals>(key: K, value: Vitals[K]): void {
    this.touch((rx) => ({ ...rx, vitals: { ...emptyVitals(), ...rx.vitals, [key]: value } }));
  }

  // ---- Investigations ----
  addInvestigation(name = '', instruction = ''): Investigation {
    const inv = emptyInvestigation({ name, instruction });
    this.touch((rx) => ({ ...rx, investigations: [...rx.investigations, inv] }));
    return inv;
  }

  updateInvestigation(id: string, patch: Partial<Investigation>): void {
    this.touch((rx) => ({ ...rx, investigations: rx.investigations.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  }

  removeInvestigation(id: string): void {
    this.touch((rx) => ({ ...rx, investigations: rx.investigations.filter((i) => i.id !== id) }));
  }

  // ---- Medicines ----
  addMedicine(name = '', extra: Partial<Medicine> = {}): Medicine {
    const known = this.usage()[name]?.last;
    const med = emptyMedicine({ name, ...(known ?? {}), ...extra });
    this.touch((rx) => ({ ...rx, medicines: [...rx.medicines, med] }));
    return med;
  }

  updateMedicine(id: string, patch: Partial<Medicine>): void {
    // Picking a known medicine pre-fills its usual dose if the row is still empty.
    if (patch.name) {
      const known = this.usage()[patch.name]?.last;
      const row = this.rx().medicines.find((m) => m.id === id);
      if (known && row && !row.dose && !row.duration) patch = { ...known, ...patch };
    }
    this.touch((rx) => ({
      ...rx,
      medicines: rx.medicines.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }

  toggleChip(id: string, chip: string): void {
    this.touch((rx) => ({
      ...rx,
      medicines: rx.medicines.map((m) =>
        m.id !== id ? m : { ...m, chips: m.chips.includes(chip) ? m.chips.filter((c) => c !== chip) : [...m.chips, chip] }),
    }));
  }

  removeMedicine(id: string): void {
    this.touch((rx) => ({ ...rx, medicines: rx.medicines.filter((m) => m.id !== id) }));
  }

  moveMedicine(id: string, delta: -1 | 1): void {
    this.touch((rx) => {
      const list = [...rx.medicines];
      const i = list.findIndex((m) => m.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return rx;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...rx, medicines: list };
    });
  }

  /** Start a fresh prescription; the current one goes to history if it has content. */
  newRx(): void {
    this.archive();
    const rx = emptyRx();
    this.rx.set({ ...rx, rxNo: this.issueNo(rx.date) });
  }

  /** Called after printing: remember the prescription and learn medicine habits. */
  archive(): void {
    const rx = this.rx();
    if (isBlank(rx)) return;
    this.history.update((h) => [rx, ...h.filter((x) => x.id !== rx.id)].slice(0, HISTORY_LIMIT));
    this.usage.update((u) => {
      const next = { ...u };
      for (const m of rx.medicines) {
        const name = m.name.trim();
        if (!name) continue;
        next[name] = {
          count: (next[name]?.count ?? 0) + 1,
          last: {
            generic: m.generic, qty: m.qty, unit: m.unit, route: m.route, dose: m.dose, timing: m.timing,
            duration: m.duration, chips: [...m.chips], note: m.note,
          },
        };
      }
      return next;
    });
  }

  open(rx: Prescription): void {
    this.archive();
    this.rx.set(upgradeRx(structuredClone(rx)));
  }

  /** Re-use a past prescription for a follow-up visit (same patient, new date and number). */
  repeat(rx: Prescription): void {
    this.archive();
    const copy = upgradeRx(structuredClone(rx));
    const fresh = emptyRx();
    this.rx.set({
      ...fresh,
      rxNo: this.issueNo(fresh.date),
      patient: copy.patient,
      vitals: { ...emptyVitals(), heightCm: copy.vitals.heightCm },
      allergies: copy.allergies,
      nkda: copy.nkda,
      diagnosis: copy.diagnosis,
      medicines: copy.medicines.map((m) => ({ ...m, id: newId('med') })),
      advice: copy.advice,
      otherInstructions: copy.otherInstructions,
    });
  }

  saveTemplate(name: string): RxTemplate {
    const rx = this.rx();
    const tpl: RxTemplate = {
      id: newId('tpl'),
      name: name.trim() || rx.diagnosis.split('\n')[0] || 'Template',
      data: {
        complaints: rx.complaints,
        examination: rx.examination,
        investigations: rx.investigations.map((i) => ({ ...i })),
        diagnosis: rx.diagnosis,
        medicines: rx.medicines.map((m) => ({ ...m, chips: [...m.chips] })),
        advice: rx.advice,
        otherInstructions: rx.otherInstructions,
      },
    };
    this.templates.update((t) => [tpl, ...t]);
    return tpl;
  }

  /** Merge a template in: text is appended, medicines/investigations are added (no duplicates). */
  applyTemplate(tpl: RxTemplate): void {
    const join = (a: string, b: string) => (a.trim() && b.trim() ? `${a.trim()}\n${b.trim()}` : a || b);
    this.touch((rx) => {
      const have = new Set(rx.medicines.map((m) => m.name.trim().toLowerCase()));
      const add = tpl.data.medicines
        .filter((m) => !have.has(m.name.trim().toLowerCase()))
        .map((m) => ({ ...m, id: newId('med') }));
      const haveInv = new Set(rx.investigations.map((i) => i.name.trim().toLowerCase()));
      const addInv = (tpl.data.investigations ?? [])
        .filter((i) => !haveInv.has(i.name.trim().toLowerCase()))
        .map((i) => ({ ...i, id: newId('inv') }));
      return {
        ...rx,
        complaints: join(rx.complaints, tpl.data.complaints),
        examination: join(rx.examination, tpl.data.examination),
        investigations: [...rx.investigations.filter((i) => i.name.trim()), ...addInv],
        diagnosis: join(rx.diagnosis, tpl.data.diagnosis),
        advice: join(rx.advice, tpl.data.advice),
        otherInstructions: join(rx.otherInstructions, tpl.data.otherInstructions ?? ''),
        medicines: [...rx.medicines.filter((m) => m.name.trim()), ...add],
      };
    });
  }

  deleteTemplate(id: string): void {
    this.templates.update((t) => t.filter((x) => x.id !== id));
  }

  /** Used by backup import. */
  replaceAll(data: { draft?: Prescription; history?: Prescription[]; templates?: RxTemplate[]; usage?: Usage }): void {
    if (data.draft) this.rx.set(upgradeRx(data.draft));
    if (data.history) this.history.set(data.history.map(upgradeRx).slice(0, HISTORY_LIMIT));
    if (data.templates) this.templates.set(data.templates.map(upgradeTemplate).filter((t): t is RxTemplate => !!t));
    if (data.usage) this.usage.set(data.usage);
  }
}
