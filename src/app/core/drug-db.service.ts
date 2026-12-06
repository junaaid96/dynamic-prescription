import { Injectable, computed, effect, signal } from '@angular/core';
import { DrugEntry, IndexedDrug, PackedDrugDb, findByLabel, indexDrugs, searchDrugs, unpack } from './drug-db';
import { readJson, writeJson } from './storage';

export const CUSTOM_DRUGS_KEY = 'rx.customDrugs.v3';
export const DRUG_DB_URL = 'drugs/bd-dgda.v1.json';

/**
 * Lazy drug database: the ~1.4 MB DGDA list (≈285 kB over the wire) is only
 * fetched the first time a medicine field is focused, then cached by the browser.
 */
@Injectable({ providedIn: 'root' })
export class DrugDbService {
  readonly status = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly source = signal('');
  private readonly bundled = signal<IndexedDrug[]>([]);
  readonly custom = signal<DrugEntry[]>(readJson<DrugEntry[]>(CUSTOM_DRUGS_KEY, []).filter(isDrugEntry));
  readonly all = computed(() => [...indexDrugs(this.custom().map((d) => ({ ...d, custom: true }))), ...this.bundled()]);
  readonly count = computed(() => this.bundled().length);
  private loading: Promise<void> | null = null;

  constructor() {
    effect(() => writeJson(CUSTOM_DRUGS_KEY, this.custom()));
  }

  load(): Promise<void> {
    if (this.loading) return this.loading;
    this.status.set('loading');
    this.loading = fetch(DRUG_DB_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((db: PackedDrugDb) => {
        this.bundled.set(indexDrugs(unpack(db)));
        this.source.set(db.source);
        this.status.set('ready');
      })
      .catch(() => {
        this.status.set('error');
        this.loading = null;
      });
    return this.loading;
  }

  search(q: string, limit = 12): IndexedDrug[] {
    return searchDrugs(this.all(), q, limit);
  }

  find(name: string): IndexedDrug | undefined {
    return findByLabel(this.all(), name);
  }

  addCustom(d: DrugEntry): void {
    const entry = { brand: d.brand.trim(), generic: d.generic.trim(), strength: d.strength.trim(), form: d.form.trim(), company: d.company.trim() };
    if (!entry.brand) return;
    this.custom.update((list) => [entry, ...list.filter((x) => !(x.brand === entry.brand && x.strength === entry.strength && x.form === entry.form))]);
  }

  removeCustom(i: number): void {
    this.custom.update((list) => list.filter((_, j) => j !== i));
  }
}

export function isDrugEntry(x: unknown): x is DrugEntry {
  const d = x as DrugEntry;
  return !!d && typeof d.brand === 'string' && typeof d.generic === 'string' &&
    typeof d.strength === 'string' && typeof d.form === 'string' && typeof d.company === 'string';
}
