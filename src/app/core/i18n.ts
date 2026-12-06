/**
 * Printed-label language. The editor UI stays English; this switches the
 * labels, footer text, dates and (optionally) digits on the printed page.
 * Medicine names stay as typed (Bangladeshi convention: brand/generic in English).
 */
import type { AgeWords, VitalLabels } from './clinical';

export type PrintLang = 'en' | 'bn';

export interface PrintLabels {
  name: string; age: string; sex: string; date: string; id: string; phone: string; rxNo: string;
  male: string; female: string; other: string;
  complaints: string; history: string; examination: string; diagnosis: string; investigations: string;
  advice: string; otherInstructions: string; followUp: string; nextVisit: string;
  allergy: string; nkda: string; page: (x: string, y: string) => string; signature: string; continued: string;
  vitals: VitalLabels; ageWords: AgeWords; reg: string;
}

export const LABELS: Record<PrintLang, PrintLabels> = {
  en: {
    name: 'Name', age: 'Age', sex: 'Sex', date: 'Date', id: 'ID', phone: 'Phone', rxNo: 'Rx No',
    male: 'Male', female: 'Female', other: 'Other',
    complaints: 'Chief complaints', history: 'History', examination: 'On examination', diagnosis: 'Diagnosis',
    investigations: 'Investigations', advice: 'Advice', otherInstructions: 'Other instructions',
    followUp: 'Follow-up', nextVisit: 'Next visit', allergy: 'Allergy', nkda: 'No known drug allergy (NKDA)',
    page: (x, y) => `Page ${x} of ${y}`, signature: 'Signature', continued: 'continued',
    vitals: { wt: 'Wt', ht: 'Ht', bmi: 'BMI', bsa: 'BSA', temp: 'Temp', bp: 'BP', spo2: 'SpO₂', pulse: 'Pulse', resp: 'RR', ofc: 'OFC', perMin: '/min' },
    ageWords: { y: 'y', m: 'm', d: 'd' }, reg: 'BMDC Reg. No.',
  },
  bn: {
    name: 'নাম', age: 'বয়স', sex: 'লিঙ্গ', date: 'তারিখ', id: 'আইডি', phone: 'ফোন', rxNo: 'ব্যবস্থাপত্র নং',
    male: 'পুরুষ', female: 'মহিলা', other: 'অন্যান্য',
    complaints: 'প্রধান সমস্যা', history: 'রোগের ইতিহাস', examination: 'শারীরিক পরীক্ষা', diagnosis: 'রোগ নির্ণয়',
    investigations: 'পরীক্ষা-নিরীক্ষা', advice: 'পরামর্শ', otherInstructions: 'অন্যান্য নির্দেশনা',
    followUp: 'পরবর্তী সাক্ষাৎ', nextVisit: 'পরবর্তী সাক্ষাতের তারিখ', allergy: 'অ্যালার্জি',
    nkda: 'কোনো ওষুধে জানা অ্যালার্জি নেই (NKDA)',
    page: (x, y) => `পৃষ্ঠা ${x} / ${y}`, signature: 'স্বাক্ষর', continued: 'চলমান',
    vitals: { wt: 'ওজন', ht: 'উচ্চতা', bmi: 'BMI', bsa: 'BSA', temp: 'তাপমাত্রা', bp: 'রক্তচাপ', spo2: 'SpO₂', pulse: 'নাড়ি', resp: 'শ্বাস', ofc: 'মাথার পরিধি', perMin: '/মিনিট' },
    ageWords: { y: 'বছর', m: 'মাস', d: 'দিন' }, reg: 'বিএমডিসি রেজি. নং',
  },
};

/** Bangla equivalents for the quick chips, used when the print language is Bangla. */
export const BN_PHRASES: Record<string, string> = {
  'Before meal': 'খাবারের আগে', 'After meal': 'খাবারের পরে', 'With meal': 'খাবারের সাথে',
  'At bedtime': 'ঘুমানোর আগে', 'Empty stomach': 'খালি পেটে', 'Continue': 'চলবে',
  'Dissolve in water': 'পানিতে গুলে', 'Shake well': 'ভালো করে ঝাঁকিয়ে', 'If fever > 100.4°F': 'জ্বর ১০০.৪°F এর বেশি হলে',
  'If needed (SOS)': 'প্রয়োজনে', 'Do not crush': 'ভাঙবেন না / চিবাবেন না', 'Gargle': 'গড়গড়া করবেন',
  'Rinse mouth after use': 'ব্যবহারের পর কুলি করবেন', 'Each nostril': 'প্রতি নাকে', 'Until finished': 'শেষ হওয়া পর্যন্ত',
  'SOS': 'প্রয়োজনে',
  oral: 'মুখে', nasal: 'নাকে', inhaled: 'শ্বাসের সাথে', nebulised: 'নেবুলাইজারে', eye: 'চোখে', ear: 'কানে',
  topical: 'ত্বকে', rectal: 'পায়ুপথে', vaginal: 'যোনিপথে', sublingual: 'জিহ্বার নিচে',
  tab: 'টি ট্যাবলেট', cap: 'টি ক্যাপসুল', tsp: 'চা-চামচ', drop: 'ফোঁটা', puff: 'চাপ', spray: 'স্প্রে', sachet: 'স্যাশে',
};

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

export function toBnDigits(s: string): string {
  return (s ?? '').replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]);
}

/** Translate whole known phrases; durations like "5 days" / "1 month" become "৫ দিন" / "১ মাস". */
export function localizePhrase(s: string, lang: PrintLang): string {
  if (lang !== 'bn' || !s) return s;
  if (BN_PHRASES[s]) return BN_PHRASES[s];
  const after = /^after\s+(\d+)\s*(days?|weeks?|months?)$/i.exec(s.trim());
  if (after) {
    const unit = /^d/i.test(after[2]) ? 'দিন' : /^w/i.test(after[2]) ? 'সপ্তাহ' : 'মাস';
    return `${after[1]} ${unit} পর`;
  }
  return s
    .replace(/\b(\d+)\s*days?\b/gi, '$1 দিন')
    .replace(/\b(\d+)\s*weeks?\b/gi, '$1 সপ্তাহ')
    .replace(/\b(\d+)\s*months?\b/gi, '$1 মাস')
    .replace(/\bafter meal\b/gi, 'খাবারের পরে')
    .replace(/\bbefore meal\b/gi, 'খাবারের আগে');
}

export function formatDate(iso: string, lang: PrintLang, bnDigits: boolean): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return iso ?? '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (lang === 'bn') {
    const s = d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
    // Intl already gives Bangla digits for bn-BD; turn them back if digits are off.
    return bnDigits ? s : s.replace(/[০-৯]/g, (c) => String(BN_DIGITS.indexOf(c)));
  }
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
