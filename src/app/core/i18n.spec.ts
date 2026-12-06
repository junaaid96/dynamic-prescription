import { formatDate, localizePhrase, toBnDigits } from './i18n';
import { medicineLines } from './rx-layout';
import { emptyMedicine } from './rx.model';

describe('Bangla printing', () => {
  it('converts digits and phrases', () => {
    expect(toBnDigits('1+0+1, 10.4')).toBe('১+০+১, ১০.৪');
    expect(localizePhrase('After meal', 'bn')).toBe('খাবারের পরে');
    expect(localizePhrase('5 days', 'bn')).toBe('5 দিন');
    expect(localizePhrase('After 7 days', 'bn')).toBe('7 দিন পর');
    expect(localizePhrase('After meal', 'en')).toBe('After meal');
  });

  it('formats dates per language', () => {
    expect(formatDate('2026-12-07', 'en', false)).toBe('07 Dec 2026');
    expect(formatDate('2026-12-07', 'bn', true)).toContain('২০২৬');
  });

  it('keeps the medicine line compact and localised', () => {
    const m = emptyMedicine({ name: 'Syr. Napa 120 mg/5 ml', generic: 'Paracetamol', qty: '5', unit: 'ml', route: 'oral', dose: '1+1+1', timing: 'After meal', duration: '3 days', chips: ['If fever > 100.4°F'] });
    expect(medicineLines(m, { lang: 'en', bnDigits: true, showGeneric: true })).toEqual({
      title: 'Syr. Napa 120 mg/5 ml', generic: 'Paracetamol', detail: '5 ml — 1+1+1 — After meal — 3 days', notes: 'If fever > 100.4°F',
    });
    const bn = medicineLines({ ...m, route: 'nasal', unit: 'spray', qty: '1' }, { lang: 'bn', bnDigits: true, showGeneric: false });
    expect(bn.detail).toBe('১ স্প্রে নাকে — ১+১+১ — খাবারের পরে — ৩ দিন');
    expect(bn.generic).toBe('');
  });
});
