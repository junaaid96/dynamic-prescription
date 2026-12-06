import { signal } from '@angular/core';

/** Last storage problem (quota full / unavailable), shown to the doctor; null when fine. */
export const storageProblem = signal<string | null>(null);

/** Tiny, defensive localStorage wrapper (private mode / quota errors never crash the app). */
export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when the browser refused to store the value (usually the ~5 MB quota). */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (storageProblem()) storageProblem.set(null);
    return true;
  } catch (e) {
    storageProblem.set(isQuota(e)
      ? 'Browser storage is full — recent changes are kept in memory only. Export a backup and remove old images or history.'
      : 'Browser storage is unavailable (private mode?) — changes are kept in memory only.');
    return false;
  }
}

/** Will this value fit? Tries the write for real and reports the outcome. */
export function tryWriteJson(key: string, value: unknown): { ok: true } | { ok: false; reason: string } {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: isQuota(e) ? 'quota' : 'unavailable' };
  }
}

function isQuota(e: unknown): boolean {
  const err = e as DOMException;
  return !!err && (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED' || err.code === 22 || err.code === 1014);
}

/** Approximate bytes used by this app (UTF-16, 2 bytes per char). */
export function storageBytes(prefix = 'rx.'): number {
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(prefix)) n += (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2;
    }
  } catch {
    /* ignore */
  }
  return n;
}

/** Most browsers give each site about 5 MB of localStorage. */
export const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024;
