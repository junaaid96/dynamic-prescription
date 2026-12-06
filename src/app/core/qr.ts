/**
 * Compact verification payload for the optional QR code.
 *
 *   RX1|<rxNo>|<yyyymmdd>|<patient initials>|<doctor reg>|<hash>
 *
 * hash = first 12 hex chars of SHA-256 over the prescription's key content.
 * There is no server: the QR proves only that the printed details match the
 * copy saved on the doctor's device when someone re-checks it there. It is NOT
 * a digital signature and cannot prove who wrote the prescription.
 */
import { displayAge } from './clinical';
import type { Prescription } from './rx.model';

export function initials(name: string): string {
  return (name ?? '').trim().split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).join('').slice(0, 4);
}

export function canonicalContent(rx: Prescription, reg: string): string {
  return JSON.stringify([
    rx.rxNo, rx.date, rx.patient.name.trim(), displayAge(rx.patient, rx.date), rx.patient.sex, reg.trim(),
    rx.medicines.filter((m) => m.name.trim()).map((m) => [m.name.trim(), m.qty, m.unit, m.route, m.dose, m.timing, m.duration]),
  ]);
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function qrPayload(rx: Prescription, reg: string): Promise<string> {
  const hash = (await sha256Hex(canonicalContent(rx, reg))).slice(0, 12);
  const clean = (s: string) => s.replace(/\|/g, '/').trim();
  return ['RX1', clean(rx.rxNo), rx.date.replace(/-/g, ''), initials(rx.patient.name), clean(reg).slice(0, 20), hash].join('|');
}

export interface ParsedPayload { rxNo: string; date: string; initials: string; reg: string; hash: string }

export function parsePayload(text: string): ParsedPayload | null {
  const p = (text ?? '').trim().split('|');
  if (p.length !== 6 || p[0] !== 'RX1' || !/^\d{8}$/.test(p[2]) || !/^[0-9a-f]{12}$/.test(p[5])) return null;
  return { rxNo: p[1], date: `${p[2].slice(0, 4)}-${p[2].slice(4, 6)}-${p[2].slice(6)}`, initials: p[3], reg: p[4], hash: p[5] };
}

export type VerifyResult =
  | { status: 'match'; rx: Prescription }
  | { status: 'changed'; rx: Prescription }
  | { status: 'unknown' }
  | { status: 'invalid' };

/** Check a scanned payload against prescriptions saved on this device. */
export async function verifyPayload(text: string, saved: Prescription[], reg: string): Promise<VerifyResult> {
  const p = parsePayload(text);
  if (!p) return { status: 'invalid' };
  const rx = saved.find((r) => r.rxNo === p.rxNo);
  if (!rx) return { status: 'unknown' };
  const hash = (await sha256Hex(canonicalContent(rx, p.reg || reg))).slice(0, 12);
  return hash === p.hash ? { status: 'match', rx } : { status: 'changed', rx };
}

/** Build an SVG path for a QR code (lazy-loads the small encoder). */
export async function qrSvgPath(text: string): Promise<{ size: number; d: string }> {
  const { default: qrcode } = await import('qrcode-generator');
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  }
  return { size: n, d };
}
