/**
 * Pure clinical helpers: age from date of birth, BMI, BSA and vitals text.
 * Everything here is deterministic and unit-tested.
 */
import type { Patient, Vitals } from './rx.model';

export interface AgeParts { years: number; months: number; days: number }

/** Parse "yyyy-mm-dd" as a local calendar date (no timezone shift). */
export function parseIsoDate(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? '');
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

/**
 * Calendar age (years, months, days) on a given date. Returns null when the
 * date of birth is missing, invalid or after the reference date.
 */
export function ageOn(dob: string, on: string): AgeParts | null {
  const b = parseIsoDate(dob);
  const t = parseIsoDate(on);
  if (!b || !t || b > t) return null;
  // Last "monthiversary" on or before the reference date (day clamped to month length,
  // so 31 Jan + 1 month = 28/29 Feb), then whole days from there.
  const anniv = (n: number) => {
    const y = b.getFullYear() + Math.floor((b.getMonth() + n) / 12);
    const m = (b.getMonth() + n) % 12;
    return Date.UTC(y, m, Math.min(b.getDate(), daysInMonth(y, m)));
  };
  const ref = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate());
  let total = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
  if (anniv(total) > ref) total -= 1;
  const days = Math.round((ref - anniv(total)) / 86_400_000);
  const years = Math.floor(total / 12);
  const months = total % 12;
  return { years, months, days };
}

export function totalMonths(a: AgeParts): number {
  return a.years * 12 + a.months;
}

export interface AgeWords { y: string; m: string; d: string }
export const AGE_WORDS_EN: AgeWords = { y: 'y', m: 'm', d: 'd' };

/**
 * Clinically conventional age text: ≥5 y → "32 y", 1–5 y → "2 y 3 m",
 * under 1 y → "7 m 12 d", under 1 month → "12 d".
 */
export function formatAge(a: AgeParts, w: AgeWords = AGE_WORDS_EN): string {
  if (a.years >= 5) return `${a.years} ${w.y}`;
  if (a.years >= 1) return a.months ? `${a.years} ${w.y} ${a.months} ${w.m}` : `${a.years} ${w.y}`;
  if (a.months >= 1) return a.days ? `${a.months} ${w.m} ${a.days} ${w.d}` : `${a.months} ${w.m}`;
  return `${a.days} ${w.d}`;
}

/** Age to print: calculated from DOB when possible, otherwise the manual text. */
export function displayAge(p: Pick<Patient, 'age' | 'dob'>, rxDate: string, w: AgeWords = AGE_WORDS_EN): string {
  const a = p.dob ? ageOn(p.dob, rxDate) : null;
  return a ? formatAge(a, w) : (p.age ?? '').trim();
}

/** Best-effort age in months (from DOB, or from manual text like "2 y", "18 m", "2 years"). */
export function ageInMonths(p: Pick<Patient, 'age' | 'dob'>, rxDate: string): number | null {
  const a = p.dob ? ageOn(p.dob, rxDate) : null;
  if (a) return totalMonths(a);
  const t = (p.age ?? '').toLowerCase();
  const y = /(\d+(?:\.\d+)?)\s*(y|yr|year)/.exec(t);
  const m = /(\d+)\s*(m|mo|month)(?!l)/.exec(t);
  const d = /(\d+)\s*(d|day)/.exec(t);
  if (!y && !m && !d) {
    const bare = /^\s*(\d+(?:\.\d+)?)\s*$/.exec(t);
    return bare ? Math.round(Number(bare[1]) * 12) : null;
  }
  return Math.round((y ? Number(y[1]) * 12 : 0) + (m ? Number(m[1]) : 0) + (d ? Number(d[1]) / 30 : 0));
}

/** Parse a positive number from text ("10.4", "10,4 kg"). */
export function num(s: string | undefined | null): number | null {
  if (s == null) return null;
  const m = /-?\d+(?:[.,]\d+)?/.exec(String(s).replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x09e6)));
  if (!m) return null;
  const n = Number(m[0].replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Body-mass index (kg/m²), 1 decimal. */
export function bmi(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** Body-surface area (Mosteller): √(height cm × weight kg / 3600), 2 decimals. */
export function bsa(weightKg: number | null, heightCm: number | null): number | null {
  if (!weightKg || !heightCm) return null;
  return Math.round(Math.sqrt((heightCm * weightKg) / 3600) * 100) / 100;
}

export interface VitalItem { key: string; label: string; value: string }

export interface VitalLabels {
  wt: string; ht: string; bmi: string; bsa: string; temp: string; bp: string; spo2: string; pulse: string; resp: string; ofc: string;
  perMin: string;
}
export const VITAL_LABELS_EN: VitalLabels = {
  wt: 'Wt', ht: 'Ht', bmi: 'BMI', bsa: 'BSA', temp: 'Temp', bp: 'BP', spo2: 'SpO₂', pulse: 'Pulse', resp: 'RR', ofc: 'OFC',
  perMin: '/min',
};

/** Only the filled vitals, in print order, with BMI and BSA derived. */
export function vitalItems(v: Vitals | undefined, l: VitalLabels = VITAL_LABELS_EN, showOfc = true): VitalItem[] {
  if (!v) return [];
  const out: VitalItem[] = [];
  const w = num(v.weightKg);
  const h = num(v.heightCm);
  if (w) out.push({ key: 'wt', label: l.wt, value: `${trim(w)} kg` });
  if (h) out.push({ key: 'ht', label: l.ht, value: `${trim(h)} cm` });
  const b = bmi(w, h);
  if (b) out.push({ key: 'bmi', label: l.bmi, value: `${b}` });
  const s = bsa(w, h);
  if (s) out.push({ key: 'bsa', label: l.bsa, value: `${s} m²` });
  const t = num(v.temp);
  if (t) out.push({ key: 'temp', label: l.temp, value: `${trim(t)}°${v.tempUnit === 'C' ? 'C' : 'F'}` });
  const sys = num(v.bpSys);
  const dia = num(v.bpDia);
  if (sys || dia) out.push({ key: 'bp', label: l.bp, value: `${sys ?? '–'}/${dia ?? '–'} mmHg` });
  const o = num(v.spo2);
  if (o) out.push({ key: 'spo2', label: l.spo2, value: `${trim(o)}%` });
  const p = num(v.pulse);
  if (p) out.push({ key: 'pulse', label: l.pulse, value: `${trim(p)}${l.perMin}` });
  const r = num(v.resp);
  if (r) out.push({ key: 'resp', label: l.resp, value: `${trim(r)}${l.perMin}` });
  const ofc = num(v.ofcCm);
  if (ofc && showOfc) out.push({ key: 'ofc', label: l.ofc, value: `${trim(ofc)} cm` });
  return out;
}

/** Soft plausibility check for the editor (never blocks). */
export function vitalWarnings(v: Vitals): string[] {
  const out: string[] = [];
  const check = (val: string, lo: number, hi: number, label: string) => {
    const n = num(val);
    if (n != null && (n < lo || n > hi)) out.push(`${label} ${val} looks unusual — please re-check.`);
  };
  check(v.weightKg, 0.3, 300, 'Weight');
  check(v.heightCm, 25, 250, 'Height');
  if (v.tempUnit === 'C') check(v.temp, 30, 44, 'Temperature'); else check(v.temp, 86, 111, 'Temperature');
  check(v.bpSys, 40, 260, 'Systolic BP');
  check(v.bpDia, 20, 160, 'Diastolic BP');
  check(v.spo2, 50, 100, 'SpO₂');
  check(v.pulse, 25, 250, 'Pulse');
  check(v.resp, 5, 100, 'Respiratory rate');
  check(v.ofcCm, 20, 65, 'OFC');
  return out;
}

function trim(n: number): string {
  return String(Math.round(n * 10) / 10);
}
