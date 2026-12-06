/**
 * Turns a prescription into an ordered list of printable blocks for the two
 * columns of the pad. The sheet component measures the blocks and paginates.
 */
import { VitalItem, ageInMonths, vitalItems } from './clinical';
import { PrintLabels, PrintLang, localizePhrase, toBnDigits } from './i18n';
import type { Medicine, Prescription } from './rx.model';
import type { PrintOptions } from './settings.model';

export type Block =
  | { id: string; kind: 'heading'; text: string; keepWithNext: true }
  | { id: string; kind: 'text'; text: string }
  | { id: string; kind: 'vitals'; items: VitalItem[] }
  | { id: string; kind: 'investigation'; index: number; name: string; instruction: string }
  | { id: string; kind: 'rx'; keepWithNext: true }
  | { id: string; kind: 'medicine'; index: number; title: string; generic: string; detail: string; notes: string }
  | { id: string; kind: 'nextVisit'; text: string }
  | { id: string; kind: 'signature' };

export interface MedicineLines { title: string; generic: string; detail: string; notes: string }

export function digits(s: string, lang: PrintLang, bn: boolean): string {
  return lang === 'bn' && bn ? toBnDigits(s) : s;
}

/** Compact printed lines for one medicine. */
export function medicineLines(m: Medicine, opts: Pick<PrintOptions, 'lang' | 'bnDigits' | 'showGeneric'>): MedicineLines {
  const lang = opts.lang;
  const L = (s: string) => localizePhrase(s, lang);
  const D = (s: string) => digits(s, lang, opts.bnDigits);
  const name = m.name.trim();
  const generic = opts.showGeneric && m.generic.trim() && !name.toLowerCase().includes(m.generic.trim().toLowerCase())
    ? m.generic.trim() : '';
  const amount = m.qty.trim()
    ? `${D(m.qty.trim())}${m.unit ? ` ${lang === 'bn' && m.unit !== 'ml' ? L(m.unit) : m.unit}` : ''}`.trim()
    : '';
  const route = m.route && m.route !== 'oral' ? L(m.route) : '';
  const parts = [
    [amount, route].filter(Boolean).join(' '),
    D(m.dose.trim()),
    L(m.timing.trim()),
    D(L(m.duration.trim())),
  ].filter(Boolean);
  const notes = [...m.chips.map((c) => L(c)), m.note.trim()].filter(Boolean).join('; ');
  return { title: name, generic, detail: parts.join(' — '), notes };
}

function paragraphs(text: string): string[] {
  return text.split('\n').map((l) => l.trimEnd()).filter((l) => l.trim());
}

export interface LayoutInput {
  rx: Prescription;
  labels: PrintLabels;
  print: PrintOptions;
  hasSideColumn: boolean;
  preprinted: boolean;
}

export function buildBlocks(input: LayoutInput): { side: Block[]; main: Block[] } {
  const { rx, labels: t, print } = input;
  const D = (s: string) => digits(s, print.lang, print.bnDigits);
  const clinical: Block[] = [];

  const months = ageInMonths(rx.patient, rx.date);
  const vitals = vitalItems(rx.vitals, t.vitals, months == null || months < 36 || !!rx.vitals?.ofcCm)
    .map((v) => ({ ...v, value: D(v.value) }));
  if (vitals.length) clinical.push({ id: 'vitals', kind: 'vitals', items: vitals });

  const sections: [string, string, string][] = [
    ['cc', t.complaints, rx.complaints],
    ['hx', t.history, rx.history],
    ['oe', t.examination, rx.examination],
    ['dx', t.diagnosis, rx.diagnosis],
  ];
  for (const [key, title, text] of sections) {
    const lines = paragraphs(text ?? '');
    if (!lines.length) continue;
    clinical.push({ id: `${key}-h`, kind: 'heading', text: title, keepWithNext: true });
    lines.forEach((l, i) => clinical.push({ id: `${key}-${i}`, kind: 'text', text: l }));
  }
  const inv = (rx.investigations ?? []).filter((i) => i.name.trim());
  if (inv.length) {
    clinical.push({ id: 'inv-h', kind: 'heading', text: t.investigations, keepWithNext: true });
    inv.forEach((i, n) => clinical.push({ id: `inv-${i.id}`, kind: 'investigation', index: n + 1, name: i.name.trim(), instruction: i.instruction.trim() }));
  }

  const main: Block[] = [{ id: 'rx', kind: 'rx', keepWithNext: true }];
  rx.medicines.filter((m) => m.name.trim()).forEach((m, i) => {
    main.push({ id: `med-${m.id}`, kind: 'medicine', index: i + 1, ...medicineLines(m, print) });
  });
  const tail: [string, string, string][] = [
    ['adv', t.advice, rx.advice],
    ['oth', t.otherInstructions, rx.otherInstructions],
  ];
  for (const [key, title, text] of tail) {
    const lines = paragraphs(text ?? '');
    if (!lines.length) continue;
    main.push({ id: `${key}-h`, kind: 'heading', text: title, keepWithNext: true });
    lines.forEach((l, i) => main.push({ id: `${key}-${i}`, kind: 'text', text: l }));
  }
  if (rx.followUp.trim()) {
    main.push({ id: 'fu', kind: 'text', text: `${t.followUp}: ${D(localizePhrase(rx.followUp.trim(), print.lang))}` });
  }
  if (rx.nextVisit && (input.preprinted || !print.nextVisitInFooter)) {
    main.push({ id: 'nv', kind: 'nextVisit', text: rx.nextVisit });
  }
  main.push({ id: 'sig', kind: 'signature' });

  return input.hasSideColumn ? { side: clinical, main } : { side: [], main: [...clinical, ...main] };
}
