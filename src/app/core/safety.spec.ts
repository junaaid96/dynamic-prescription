import { checkPrescription, ingredients } from './safety';

const med = (id: string, name: string, generic = '') => ({ id, name, generic });

describe('safety checks', () => {
  it('normalises ingredients (salts, combinations, synonyms)', () => {
    expect(ingredients('Ambroxol Hydrochloride')).toEqual(['ambroxol']);
    expect(ingredients('Amoxicillin Trihydrate + Clavulanic Acid')).toEqual(['amoxicillin', 'clavulanate']);
    expect(ingredients('Esomeprazole Magnesium Trihydrate')).toEqual(['esomeprazole']);
    expect(ingredients('Calcium Carbonate + Vitamin D3')).toEqual(['calcium carbonate', 'vitamin d']);
    expect(ingredients('Acetaminophen')).toEqual(['paracetamol']);
  });

  it('flags two paracetamol products (Napa syrup + Napa tablet)', () => {
    const w = checkPrescription([med('a', 'Syr. Napa 120 mg/5 ml', 'Paracetamol'), med('b', 'Tab. Napa 500 mg', 'Paracetamol')]);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ kind: 'duplicate', severity: 'high', medIds: ['a', 'b'] });
    expect(w[0].message).toContain('Paracetamol');
  });

  it('flags two ambroxol products even with different salt names', () => {
    const w = checkPrescription([med('a', 'Syr. Ambrox 15 mg/5 ml', 'Ambroxol Hydrochloride'), med('b', 'Syr. Ambolyt', 'Ambroxol')]);
    expect(w.some((x) => x.kind === 'duplicate' && x.message.includes('Ambroxol'))).toBe(true);
  });

  it('detects ingredients from the name when no generic is set', () => {
    const w = checkPrescription([med('a', 'Tab. Paracetamol 500 mg'), med('b', 'Syr. Paracetamol 120 mg/5 ml')]);
    expect(w[0].kind).toBe('duplicate');
  });

  it('flags two drugs of the same class', () => {
    const w = checkPrescription([med('a', 'Fexo', 'Fexofenadine Hydrochloride'), med('b', 'Alatrol', 'Cetirizine Dihydrochloride')]);
    expect(w.map((x) => x.kind)).toContain('class');
  });

  it('flags curated interactions and QT combinations', () => {
    const w = checkPrescription([med('a', 'Clarin', 'Clarithromycin'), med('b', 'Atova', 'Atorvastatin Calcium')]);
    expect(w.some((x) => x.kind === 'interaction' && x.severity === 'high')).toBe(true);
    const qt = checkPrescription([med('a', 'Motigut', 'Domperidone'), med('b', 'Zimax', 'Azithromycin')]);
    expect(qt.some((x) => x.message.includes('QT'))).toBe(true);
  });

  it('cross-checks allergies', () => {
    const w = checkPrescription([med('a', 'Moxacil', 'Amoxicillin')], 'Penicillin (rash)');
    expect(w[0]).toMatchObject({ kind: 'allergy', severity: 'high' });
  });

  it('is quiet for a sensible prescription', () => {
    expect(checkPrescription([med('a', 'Syr. Napa', 'Paracetamol'), med('b', 'Syr. Ambrox', 'Ambroxol'), med('c', 'Syr. Fexo', 'Fexofenadine')])).toEqual([]);
  });
});
