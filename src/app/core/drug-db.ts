/**
 * Brand ↔ generic drug data. The bundled list is the DGDA register of
 * allopathic human medicines (via BDMedData, CC0); the doctor can add their own.
 */
import type { DoseUnit, Route } from './rx.model';

export interface DrugEntry {
  brand: string;
  generic: string;
  strength: string;
  form: string;
  company: string;
  /** true for the doctor's own entries. */
  custom?: boolean;
}

/** Compact on-disk format of public/drugs/bd-dgda.v1.json. */
export interface PackedDrugDb {
  v: number;
  source: string;
  companies: string[];
  forms: string[];
  generics: string[];
  /** [brand, genericIdx, strength, formIdx, companyIdx] */
  rows: [string, number, string, number, number][];
}

export function unpack(db: PackedDrugDb): DrugEntry[] {
  return db.rows.map(([brand, g, strength, f, c]) => ({
    brand, generic: db.generics[g] ?? '', strength, form: db.forms[f] ?? '', company: db.companies[c] ?? '',
  }));
}

export function norm(s: string): string {
  return (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function formPrefix(form: string): string {
  const f = form.toLowerCase();
  if (f.includes('inhalation capsule')) return 'Inh. Cap.';
  if (f.includes('tablet')) return 'Tab.';
  if (f.includes('capsule')) return 'Cap.';
  if (f.includes('syrup')) return 'Syr.';
  if (f.includes('suspension')) return 'Susp.';
  if (f.includes('nasal spray')) return 'Nasal Spray';
  if (f.includes('nasal drop')) return 'Nasal Drop';
  if (f.includes('eye') && f.includes('ointment')) return 'Eye Oint.';
  if (f.includes('eye') || f.includes('ear')) return f.includes('ear') && !f.includes('eye') ? 'Ear Drop' : 'Eye Drop';
  if (f.includes('drop')) return 'Drop';
  if (f.includes('nebuli')) return 'Neb.';
  if (f.includes('inhal') || f.includes('inhaler') || f.includes('aerosol')) return 'Inh.';
  if (f.includes('inject') || f.includes('infusion')) return 'Inj.';
  if (f.includes('ointment')) return 'Oint.';
  if (f.includes('cream')) return 'Cream';
  if (f.includes('gel')) return 'Gel';
  if (f.includes('lotion')) return 'Lotion';
  if (f.includes('suppositor')) return 'Supp.';
  if (f.includes('sachet') || f.includes('saline')) return 'Sach.';
  if (f.includes('mouth')) return 'Mouthwash';
  if (f.includes('spray')) return 'Spray';
  if (f.includes('solution')) return 'Sol.';
  return form ? `${form}` : '';
}

/** Sensible default unit and route for a dosage form (the doctor can change both). */
export function defaultsForForm(form: string): { unit: DoseUnit; route: Route } {
  const f = form.toLowerCase();
  if (f.includes('inhalation capsule')) return { unit: 'cap', route: 'inhaled' };
  if (f.includes('nasal')) return { unit: f.includes('spray') ? 'spray' : 'drop', route: 'nasal' };
  if (f.includes('eye')) return { unit: f.includes('ointment') ? 'apply' : 'drop', route: 'eye' };
  if (f.includes('ear')) return { unit: 'drop', route: 'ear' };
  if (f.includes('nebuli') || f.includes('respirator')) return { unit: 'ml', route: 'nebulised' };
  if (f.includes('inhal') || f.includes('aerosol') || f.includes('inhaler')) return { unit: 'puff', route: 'inhaled' };
  if (f.includes('tablet')) return { unit: 'tab', route: 'oral' };
  if (f.includes('capsule')) return { unit: 'cap', route: 'oral' };
  if (f.includes('drop')) return { unit: 'drop', route: 'oral' };
  if (f.includes('syrup') || f.includes('suspension') || f.includes('solution') || f.includes('elixir')) return { unit: 'ml', route: 'oral' };
  if (f.includes('im injection')) return { unit: 'amp', route: 'IM' };
  if (f.includes('sc injection') || f.includes('subcut')) return { unit: 'IU', route: 'SC' };
  if (f.includes('inject') || f.includes('infusion')) return { unit: 'amp', route: 'IV' };
  if (f.includes('suppositor')) return { unit: 'supp', route: 'rectal' };
  if (f.includes('vaginal')) return { unit: 'apply', route: 'vaginal' };
  if (/cream|ointment|gel|lotion|topical/.test(f)) return { unit: 'apply', route: 'topical' };
  if (f.includes('sachet') || f.includes('saline') || f.includes('powder')) return { unit: 'sachet', route: 'oral' };
  if (f.includes('spray')) return { unit: 'spray', route: 'topical' };
  return { unit: '', route: '' };
}

/** "Napa 125" with strength "125 mg" → "Napa" (strength is printed separately). */
export function cleanBrand(brand: string, strength: string): string {
  const b = brand.replace(/\s+/g, ' ').trim();
  const n = /^(\d+(?:\.\d+)?)/.exec(strength.trim())?.[1];
  if (n && b.endsWith(` ${n}`)) return b.slice(0, -n.length - 1).trim();
  return b;
}

/** Printed line for a drug: "Syr. Napa 120 mg/5 ml". */
export function displayName(d: Pick<DrugEntry, 'brand' | 'strength' | 'form'>): string {
  return [formPrefix(d.form), cleanBrand(d.brand, d.strength), d.strength].filter(Boolean).join(' ').replace(/\s+/g, ' ');
}

export interface IndexedDrug extends DrugEntry { label: string; key: string; brandKey: string; genericKey: string }

export function indexDrugs(list: DrugEntry[]): IndexedDrug[] {
  return list.map((d) => ({ ...d, label: displayName(d), key: norm(displayName(d)), brandKey: norm(d.brand), genericKey: norm(d.generic) }));
}

/** Ranked search: brand prefix, then generic prefix, then substring. Custom entries first. */
export function searchDrugs(list: IndexedDrug[], query: string, limit = 12): IndexedDrug[] {
  const q = norm(query.replace(/^(tab|cap|syr|susp|inj|drop|inh|sach|supp|neb|oint|cream|gel)\.?\s+/i, ''));
  if (q.length < 2) return [];
  const scored: { d: IndexedDrug; s: number }[] = [];
  for (const d of list) {
    let s = -1;
    if (d.brandKey.startsWith(q)) s = 0;
    else if (d.genericKey.startsWith(q)) s = 2;
    else if (d.brandKey.includes(q)) s = 3;
    else if (q.length >= 4 && d.genericKey.includes(q)) s = 4;
    if (s < 0) continue;
    if (d.custom) s -= 1;
    scored.push({ d, s });
  }
  scored.sort((a, b) => a.s - b.s || a.d.brand.length - b.d.brand.length || a.d.label.localeCompare(b.d.label));
  const seen = new Set<string>();
  const out: IndexedDrug[] = [];
  for (const { d } of scored) {
    if (seen.has(d.key)) continue;
    seen.add(d.key);
    out.push(d);
    if (out.length >= limit) break;
  }
  return out;
}

/** Find the entry a printed medicine name refers to. */
export function findByLabel(list: IndexedDrug[], name: string): IndexedDrug | undefined {
  const k = norm(name);
  return k ? list.find((d) => d.key === k) : undefined;
}
