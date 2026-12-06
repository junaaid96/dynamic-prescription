import { ageInMonths, ageOn, bmi, bsa, displayAge, formatAge, num, vitalItems, vitalWarnings } from './clinical';
import { emptyVitals } from './rx.model';

describe('clinical helpers', () => {
  it('calculates calendar age in years, months and days', () => {
    expect(ageOn('2024-09-10', '2026-12-07')).toEqual({ years: 2, months: 2, days: 27 });
    expect(ageOn('2026-12-07', '2026-12-07')).toEqual({ years: 0, months: 0, days: 0 });
    expect(ageOn('1990-12-08', '2026-12-07')).toEqual({ years: 35, months: 11, days: 29 });
  });

  it('borrows the right month length and handles leap days', () => {
    expect(ageOn('2026-01-31', '2026-03-01')).toEqual({ years: 0, months: 1, days: 1 });
    expect(ageOn('2024-02-29', '2025-02-28')).toEqual({ years: 1, months: 0, days: 0 });
    expect(ageOn('2024-03-31', '2024-04-30')).toEqual({ years: 0, months: 1, days: 0 });
    expect(ageOn('2024-02-29', '2028-02-29')).toEqual({ years: 4, months: 0, days: 0 });
  });

  it('rejects missing, invalid or future dates of birth', () => {
    expect(ageOn('', '2026-12-07')).toBeNull();
    expect(ageOn('2026-02-30', '2026-12-07')).toBeNull();
    expect(ageOn('2027-01-01', '2026-12-07')).toBeNull();
  });

  it('formats age the clinical way', () => {
    expect(formatAge({ years: 35, months: 4, days: 2 })).toBe('35 y');
    expect(formatAge({ years: 2, months: 3, days: 9 })).toBe('2 y 3 m');
    expect(formatAge({ years: 0, months: 7, days: 12 })).toBe('7 m 12 d');
    expect(formatAge({ years: 0, months: 0, days: 9 })).toBe('9 d');
    expect(formatAge({ years: 2, months: 0, days: 1 }, { y: 'বছর', m: 'মাস', d: 'দিন' })).toBe('2 বছর');
  });

  it('uses DOB when present, otherwise the manual age', () => {
    expect(displayAge({ dob: '2024-09-10', age: '5 y' }, '2026-12-07')).toBe('2 y 2 m');
    expect(displayAge({ dob: '', age: '2 years' }, '2026-12-07')).toBe('2 years');
    expect(ageInMonths({ dob: '', age: '2 y 3 m' }, '2026-12-07')).toBe(27);
    expect(ageInMonths({ dob: '', age: '18 months' }, '2026-12-07')).toBe(18);
    expect(ageInMonths({ dob: '', age: '' }, '2026-12-07')).toBeNull();
  });

  it('parses numbers including Bangla digits', () => {
    expect(num('10.4 kg')).toBe(10.4);
    expect(num('১০.৪')).toBe(10.4);
    expect(num('10,4')).toBe(10.4);
    expect(num('')).toBeNull();
    expect(num('-3')).toBeNull();
  });

  it('computes BMI and Mosteller BSA', () => {
    expect(bmi(70, 175)).toBe(22.9);
    expect(bmi(10.4, 85)).toBe(14.4);
    expect(bsa(70, 175)).toBe(1.84);
    expect(bsa(10.4, 85)).toBe(0.5);
    expect(bmi(null, 170)).toBeNull();
    expect(bsa(60, null)).toBeNull();
  });

  it('lists only the filled vitals with derived BMI/BSA', () => {
    expect(vitalItems(emptyVitals())).toEqual([]);
    const items = vitalItems({ ...emptyVitals(), weightKg: '10.4', heightCm: '85', temp: '100.2', spo2: '97', bpSys: '', ofcCm: '47' });
    expect(items.map((i) => `${i.label} ${i.value}`)).toEqual(['Wt 10.4 kg', 'Ht 85 cm', 'BMI 14.4', 'BSA 0.5 m²', 'Temp 100.2°F', 'SpO₂ 97%', 'OFC 47 cm']);
    expect(vitalItems({ ...emptyVitals(), ofcCm: '47' }, undefined, false)).toEqual([]);
  });

  it('flags implausible vitals without blocking', () => {
    expect(vitalWarnings({ ...emptyVitals(), weightKg: '10.4', temp: '100' })).toEqual([]);
    expect(vitalWarnings({ ...emptyVitals(), temp: '39' })[0]).toContain('Temperature');
    expect(vitalWarnings({ ...emptyVitals(), temp: '39', tempUnit: 'C' })).toEqual([]);
  });
});
