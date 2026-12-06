/**
 * Weight-based dose REFERENCE. It only displays a formula and the arithmetic
 * for the entered weight; it never fills a dose. Values are common paediatric
 * references (BNF for Children, WHO Pocket Book of Hospital Care for Children)
 * summarised for convenience — the prescriber must confirm every dose.
 */
import { num } from './clinical';
import { ingredients } from './safety';

interface MgPerKg {
  kind: 'mgkg';
  /** mg/kg per dose (perDose) or per day (perDay). */
  per: 'dose' | 'day';
  lo: number;
  hi: number;
  frequency: string;
  maxPerDayMgKg?: number;
  maxPerDoseMg?: number;
  note?: string;
}
interface AgeBand { kind: 'age'; bands: { fromMonths: number; toMonths: number; text: string }[]; note?: string }
type Rule = MgPerKg | AgeBand;

export const DOSE_RULES: Record<string, Rule> = {
  paracetamol: { kind: 'mgkg', per: 'dose', lo: 10, hi: 15, frequency: 'every 4–6 h (max 4 doses/day)', maxPerDayMgKg: 60, maxPerDoseMg: 1000 },
  ibuprofen: { kind: 'mgkg', per: 'dose', lo: 5, hi: 10, frequency: 'every 6–8 h, with food', maxPerDayMgKg: 30, maxPerDoseMg: 400, note: 'Avoid in dehydration; not under 3 months.' },
  amoxicillin: { kind: 'mgkg', per: 'day', lo: 25, hi: 50, frequency: 'divided 8–12 hourly', note: 'Severe infection: up to 80–90 mg/kg/day.' },
  azithromycin: { kind: 'mgkg', per: 'day', lo: 10, hi: 10, frequency: 'once daily for 3 days', maxPerDoseMg: 500 },
  cefixime: { kind: 'mgkg', per: 'day', lo: 8, hi: 8, frequency: 'once daily or divided 12 hourly', maxPerDoseMg: 400 },
  cefuroxime: { kind: 'mgkg', per: 'day', lo: 20, hi: 30, frequency: 'divided 12 hourly', maxPerDoseMg: 500 },
  metronidazole: { kind: 'mgkg', per: 'day', lo: 20, hi: 30, frequency: 'divided 8 hourly', maxPerDoseMg: 400 },
  ambroxol: { kind: 'mgkg', per: 'day', lo: 1.2, hi: 1.6, frequency: 'divided 8–12 hourly' },
  salbutamol: { kind: 'mgkg', per: 'dose', lo: 0.1, hi: 0.15, frequency: '3 times daily (oral)', maxPerDoseMg: 4, note: 'Inhaled route preferred for wheeze.' },
  domperidone: { kind: 'mgkg', per: 'dose', lo: 0.25, hi: 0.25, frequency: 'up to 3 times daily', maxPerDayMgKg: 0.75, note: 'Shortest course; QT risk.' },
  ondansetron: { kind: 'mgkg', per: 'dose', lo: 0.1, hi: 0.15, frequency: 'single dose, may repeat 8–12 hourly', maxPerDoseMg: 4 },
  deferasirox: { kind: 'mgkg', per: 'day', lo: 20, hi: 40, frequency: 'once daily', note: 'Dispersible-tablet range; film-coated tablets use ~14–28 mg/kg/day. Check ferritin, renal and liver function.' },
  iron: { kind: 'mgkg', per: 'day', lo: 3, hi: 6, frequency: 'elemental iron, 1–3 divided doses', note: 'Calculate on ELEMENTAL iron.' },
  fexofenadine: { kind: 'age', bands: [
    { fromMonths: 6, toMonths: 24, text: '15 mg twice daily' },
    { fromMonths: 24, toMonths: 144, text: '30 mg twice daily' },
    { fromMonths: 144, toMonths: 1200, text: '120–180 mg once daily' },
  ] },
  cetirizine: { kind: 'age', bands: [
    { fromMonths: 12, toMonths: 24, text: '2.5 mg twice daily' },
    { fromMonths: 24, toMonths: 72, text: '2.5 mg twice daily (or 5 mg once daily)' },
    { fromMonths: 72, toMonths: 144, text: '5 mg twice daily' },
    { fromMonths: 144, toMonths: 1200, text: '10 mg once daily' },
  ] },
  montelukast: { kind: 'age', bands: [
    { fromMonths: 6, toMonths: 72, text: '4 mg once daily (evening)' },
    { fromMonths: 72, toMonths: 180, text: '5 mg once daily (evening)' },
    { fromMonths: 180, toMonths: 1200, text: '10 mg once daily (evening)' },
  ] },
  zinc: { kind: 'age', bands: [
    { fromMonths: 0, toMonths: 6, text: '10 mg once daily for 10–14 days (diarrhoea)' },
    { fromMonths: 6, toMonths: 1200, text: '20 mg once daily for 10–14 days (diarrhoea)' },
  ] },
};

/** mg per ml from "120 mg/5 ml", "6 mg/ml"; mg per unit from "500 mg". */
export function parseStrength(strength: string): { mgPerMl?: number; mgPerUnit?: number } {
  const s = (strength ?? '').toLowerCase().replace(/\s+/g, ' ');
  const conc = /(\d+(?:\.\d+)?)\s*(mg|mcg|g)\s*\/\s*(\d+(?:\.\d+)?)?\s*ml/.exec(s);
  const toMg = (v: number, u: string) => (u === 'g' ? v * 1000 : u === 'mcg' ? v / 1000 : v);
  if (conc) return { mgPerMl: toMg(Number(conc[1]), conc[2]) / (conc[3] ? Number(conc[3]) : 1) };
  const solid = /^(\d+(?:\.\d+)?)\s*(mg|mcg|g)\b/.exec(s.trim());
  if (solid && !s.includes('+')) return { mgPerUnit: toMg(Number(solid[1]), solid[2]) };
  return {};
}

export interface DoseReference { generic: string; formula: string; lines: string[]; note?: string }

const r1 = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);

export function doseReference(generic: string, strengthText: string, weightKg: string, ageMonths: number | null): DoseReference | null {
  const ing = ingredients(generic).map((i) => (i === 'ferrous' ? 'iron' : i));
  if (ing.length !== 1) return null; // combinations: no simple formula
  const rule = DOSE_RULES[ing[0]];
  if (!rule) return null;
  const name = ing[0].charAt(0).toUpperCase() + ing[0].slice(1);
  if (rule.kind === 'age') {
    const band = ageMonths == null ? null : rule.bands.find((b) => ageMonths >= b.fromMonths && ageMonths < b.toMonths);
    return {
      generic: name,
      formula: 'Age-based dosing',
      lines: band ? [`For this age: ${band.text}`] : rule.bands.map((b) => `${fmtMonths(b.fromMonths)}–${fmtMonths(b.toMonths)}: ${b.text}`),
      note: rule.note,
    };
  }
  const per = rule.per === 'dose' ? 'mg/kg/dose' : 'mg/kg/day';
  const formula = `${rule.lo === rule.hi ? rule.lo : `${rule.lo}–${rule.hi}`} ${per}, ${rule.frequency}` +
    (rule.maxPerDayMgKg ? `; max ${rule.maxPerDayMgKg} mg/kg/day` : '') + (rule.maxPerDoseMg ? `; max ${rule.maxPerDoseMg} mg/dose` : '');
  const w = num(weightKg);
  const lines: string[] = [];
  if (!w) {
    lines.push('Enter the weight in Vitals to see the arithmetic.');
  } else {
    let lo = rule.lo * w;
    let hi = rule.hi * w;
    if (rule.per === 'dose' && rule.maxPerDoseMg) { lo = Math.min(lo, rule.maxPerDoseMg); hi = Math.min(hi, rule.maxPerDoseMg); }
    const range = lo === hi ? `${r1(lo)} mg` : `${r1(lo)}–${r1(hi)} mg`;
    lines.push(`${w} kg × ${rule.lo === rule.hi ? rule.lo : `${rule.lo}–${rule.hi}`} = ${range} per ${rule.per}`);
    const st = parseStrength(strengthText);
    if (st.mgPerMl) lines.push(`≈ ${r1(lo / st.mgPerMl)}${lo === hi ? '' : `–${r1(hi / st.mgPerMl)}`} ml per ${rule.per} at ${strengthText}`);
    if (st.mgPerUnit) lines.push(`≈ ${r1(lo / st.mgPerUnit)}${lo === hi ? '' : `–${r1(hi / st.mgPerUnit)}`} × ${strengthText} per ${rule.per}`);
    if (rule.maxPerDayMgKg) lines.push(`Daily maximum: ${r1(rule.maxPerDayMgKg * w)} mg`);
  }
  return { generic: name, formula, lines, note: rule.note };
}

function fmtMonths(m: number): string {
  if (m >= 1200) return 'adult';
  return m < 24 ? `${m} m` : `${Math.round(m / 12)} y`;
}
