import { doseReference, parseStrength } from './dose-helper';

describe('dose helper (reference only)', () => {
  it('parses strengths', () => {
    expect(parseStrength('120 mg/5 ml')).toEqual({ mgPerMl: 24 });
    expect(parseStrength('500 mg')).toEqual({ mgPerUnit: 500 });
    expect(parseStrength('100 mcg')).toEqual({ mgPerUnit: 0.1 });
  });

  it('shows the paracetamol formula and arithmetic for 10.4 kg', () => {
    const r = doseReference('Paracetamol', '120 mg/5 ml', '10.4', 26)!;
    expect(r.formula).toContain('10–15 mg/kg/dose');
    expect(r.lines[0]).toBe('10.4 kg × 10–15 = 104–156 mg per dose');
    expect(r.lines[1]).toBe('≈ 4.3–6.5 ml per dose at 120 mg/5 ml');
    expect(r.lines).toContain('Daily maximum: 624 mg');
  });

  it('uses age bands for antihistamines', () => {
    expect(doseReference('Fexofenadine Hydrochloride', '', '10.4', 26)!.lines).toEqual(['For this age: 30 mg twice daily']);
  });

  it('asks for weight instead of guessing, and skips unknown or combination drugs', () => {
    expect(doseReference('Ambroxol', '15 mg/5 ml', '', null)!.lines[0]).toContain('Enter the weight');
    expect(doseReference('Tiemonium Methylsulphate', '', '10', 24)).toBeNull();
    expect(doseReference('Amoxicillin + Clavulanic Acid', '', '10', 24)).toBeNull();
  });
});
