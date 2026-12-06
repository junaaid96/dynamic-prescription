import { cleanBrand, defaultsForForm, displayName, findByLabel, indexDrugs, searchDrugs, unpack } from './drug-db';

const db = indexDrugs(unpack({
  v: 1, source: 'test', companies: ['Beximco', 'Renata', 'ACI'], forms: ['Syrup', 'Tablet', 'Nasal Spray'],
  generics: ['Paracetamol', 'Tiemonium Methylsulphate', 'Fexofenadine Hydrochloride', 'Azelastine'],
  rows: [
    ['Napa', 0, '120 mg/5 ml', 0, 0], ['Napa', 0, '500 mg', 1, 0], ['Algin', 1, '200 mg/100 ml', 0, 1],
    ['Fexo 120', 2, '120 mg', 1, 2], ['Azep', 3, '0.1%', 2, 2],
  ],
}));

describe('drug database', () => {
  it('builds printed names with form prefix and strength', () => {
    expect(displayName({ brand: 'Napa', strength: '120 mg/5 ml', form: 'Syrup' })).toBe('Syr. Napa 120 mg/5 ml');
    expect(cleanBrand('Fexo 120', '120 mg')).toBe('Fexo');
    expect(displayName({ brand: 'Fexo 120', strength: '120 mg', form: 'Tablet' })).toBe('Tab. Fexo 120 mg');
  });

  it('searches brands first, then generics', () => {
    expect(searchDrugs(db, 'nap').map((d) => d.label).sort()).toEqual(['Syr. Napa 120 mg/5 ml', 'Tab. Napa 500 mg']);
    expect(searchDrugs(db, 'paracet').every((d) => d.generic === 'Paracetamol')).toBe(true);
    expect(searchDrugs(db, 'syr algin')[0].label).toBe('Syr. Algin 200 mg/100 ml');
    expect(searchDrugs(db, 'a')).toEqual([]);
  });

  it('maps a picked label back to brand + generic', () => {
    expect(findByLabel(db, 'Syr. Napa 120 mg/5 ml')?.generic).toBe('Paracetamol');
    expect(findByLabel(db, 'Syr. Unknown')).toBeUndefined();
  });

  it('suggests unit and route from the dosage form', () => {
    expect(defaultsForForm('Syrup')).toEqual({ unit: 'ml', route: 'oral' });
    expect(defaultsForForm('Nasal Spray')).toEqual({ unit: 'spray', route: 'nasal' });
    expect(defaultsForForm('Aerosol Inhalation')).toEqual({ unit: 'puff', route: 'inhaled' });
    expect(defaultsForForm('Paediatric Drops')).toEqual({ unit: 'drop', route: 'oral' });
    expect(defaultsForForm('IM Injection')).toEqual({ unit: 'amp', route: 'IM' });
  });
});
