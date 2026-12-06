/**
 * Versioned JSON backup of everything the app stores. Import validates the
 * file and lets the doctor MERGE (keep both, newest wins per item) or REPLACE.
 */
import type { DrugEntry } from './drug-db';
import { isDrugEntry } from './drug-db.service';
import { upgradeRx, upgradeTemplate } from './migrate';
import type { PadProfile } from './pad.model';
import type { Prescription, RxTemplate } from './rx.model';
import type { Usage } from './rx.store';
import { Images, Settings, normalizeImages, normalizeSettings } from './settings.model';

export const BACKUP_FORMAT = 'dynamic-prescription-backup';
export const BACKUP_VERSION = 1;

export interface BackupData {
  pads: { pads: PadProfile[]; activeId: string };
  draft: Prescription;
  history: Prescription[];
  templates: RxTemplate[];
  usage: Usage;
  settings: Settings;
  images: Images;
  customDrugs: DrugEntry[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  schema: number;
  exportedAt: string;
  data: BackupData;
}

export interface BackupSummary { pads: number; history: number; templates: number; customDrugs: number; images: number; exportedAt: string }

export type ValidationResult =
  | { ok: true; data: BackupData; summary: BackupSummary; warnings: string[] }
  | { ok: false; errors: string[] };

export function makeBackup(data: BackupData, schema: number, now = new Date()): BackupFile {
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, schema, exportedAt: now.toISOString(), data };
}

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function isPad(p: unknown): p is PadProfile {
  return isObj(p) && typeof p['id'] === 'string' && typeof p['widthMm'] === 'number' && typeof p['heightMm'] === 'number' &&
    p['widthMm'] > 0 && p['heightMm'] > 0 && isObj(p['margins']);
}

/** Parse + validate an untrusted backup (string or object). Never throws. */
export function validateBackup(input: unknown): ValidationResult {
  let raw: unknown = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, errors: ['This file is not valid JSON.'] };
    }
  }
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ['The file does not contain a backup object.'] };
  if (raw['format'] !== BACKUP_FORMAT) errors.push('This is not a Prescription Pad backup file.');
  const version = raw['version'];
  if (typeof version !== 'number') errors.push('Backup version is missing.');
  else if (version > BACKUP_VERSION) errors.push(`This backup was made by a newer version of the app (v${version}). Update the app first.`);
  const d = raw['data'];
  if (!isObj(d)) errors.push('Backup has no data section.');
  if (errors.length) return { ok: false, errors };
  const data = d as Record<string, unknown>;

  const padsIn = isObj(data['pads']) && Array.isArray(data['pads']['pads']) ? (data['pads']['pads'] as unknown[]) : [];
  const pads = padsIn.filter(isPad);
  if (padsIn.length !== pads.length) warnings.push(`${padsIn.length - pads.length} invalid pad(s) skipped.`);
  const activeId = isObj(data['pads']) && typeof data['pads']['activeId'] === 'string' ? (data['pads']['activeId'] as string) : pads[0]?.id ?? '';

  const asList = (k: string): unknown[] => (Array.isArray(data[k]) ? (data[k] as unknown[]) : []);
  const history = asList('history').filter(isObj).filter((r) => isObj(r['patient']) && Array.isArray(r['medicines'])).map(upgradeRx);
  if (asList('history').length !== history.length) warnings.push(`${asList('history').length - history.length} invalid prescription(s) skipped.`);
  const templates = asList('templates').map(upgradeTemplate).filter((t): t is RxTemplate => !!t);
  const customDrugs = asList('customDrugs').filter(isDrugEntry);
  const usage: Usage = {};
  if (isObj(data['usage'])) {
    for (const [k, v] of Object.entries(data['usage'])) {
      if (isObj(v) && typeof v['count'] === 'number') usage[k] = { count: v['count'] as number, last: isObj(v['last']) ? (v['last'] as Usage[string]['last']) : {} };
    }
  }
  const draft = isObj(data['draft']) ? upgradeRx(data['draft']) : upgradeRx({});
  const images = normalizeImages(data['images']);
  const result: BackupData = {
    pads: { pads, activeId }, draft, history, templates, usage,
    settings: normalizeSettings(data['settings']), images, customDrugs,
  };
  if (!pads.length && !history.length && !templates.length && !customDrugs.length && !isObj(data['settings'])) {
    return { ok: false, errors: ['The backup is empty.'] };
  }
  return {
    ok: true, data: result, warnings,
    summary: {
      pads: pads.length, history: history.length, templates: templates.length, customDrugs: customDrugs.length,
      images: (images.signature ? 1 : 0) + (images.stamp ? 1 : 0), exportedAt: String(raw['exportedAt'] ?? ''),
    },
  };
}

function byId<T extends { id: string }>(a: T[], b: T[], newer: (x: T, y: T) => T = (_x, y) => y): T[] {
  const map = new Map<string, T>();
  for (const x of a) map.set(x.id, x);
  for (const y of b) map.set(y.id, map.has(y.id) ? newer(map.get(y.id)!, y) : y);
  return [...map.values()];
}

/**
 * Merge: union of pads, history, templates and custom drugs (same id → newest
 * wins). Current settings, draft and images stay; images are filled in only when
 * missing here. Usage counts are added together.
 */
export function mergeBackup(current: BackupData, incoming: BackupData): BackupData {
  const history = byId(current.history, incoming.history, (x, y) => (y.updatedAt > x.updatedAt ? y : x))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const usage: Usage = { ...current.usage };
  for (const [k, v] of Object.entries(incoming.usage)) {
    usage[k] = usage[k] ? { count: usage[k].count + v.count, last: usage[k].last } : v;
  }
  const drugKey = (d: DrugEntry) => `${d.brand}|${d.strength}|${d.form}`.toLowerCase();
  const seen = new Set(current.customDrugs.map(drugKey));
  return {
    pads: { pads: byId(current.pads.pads, incoming.pads.pads, (x) => x), activeId: current.pads.activeId },
    draft: current.draft,
    history,
    templates: byId(current.templates, incoming.templates, (x) => x),
    usage,
    settings: {
      ...current.settings,
      doctor: current.settings.doctor.name.trim() ? current.settings.doctor : incoming.settings.doctor,
    },
    images: {
      signature: current.images.signature ?? incoming.images.signature,
      stamp: current.images.stamp ?? incoming.images.stamp,
    },
    customDrugs: [...current.customDrugs, ...incoming.customDrugs.filter((d) => !seen.has(drugKey(d)))],
  };
}
