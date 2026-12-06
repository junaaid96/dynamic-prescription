import { TestBed } from '@angular/core/testing';
import { RxStore } from './rx.store';

describe('RxStore', () => {
  let store: RxStore;
  beforeEach(() => {
    localStorage.clear();
    store = TestBed.inject(RxStore);
  });

  it('edits patient, fields and medicines', () => {
    store.setPatient('name', 'Rahim');
    store.setField('diagnosis', 'Viral fever');
    const m = store.addMedicine('Tab. Paracetamol 500 mg');
    store.updateMedicine(m.id, { dose: '1+1+1' });
    const rx = store.rx();
    expect(rx.patient.name).toBe('Rahim');
    expect(rx.diagnosis).toBe('Viral fever');
    expect(rx.medicines[0]).toMatchObject({ name: 'Tab. Paracetamol 500 mg', dose: '1+1+1' });
  });

  it('reorders and removes medicines', () => {
    const a = store.addMedicine('A');
    const b = store.addMedicine('B');
    store.moveMedicine(b.id, -1);
    expect(store.rx().medicines.map((m) => m.name)).toEqual(['B', 'A']);
    store.removeMedicine(a.id);
    expect(store.rx().medicines.map((m) => m.name)).toEqual(['B']);
  });

  it('learns favourites and pre-fills their usual dose', () => {
    for (let i = 0; i < 2; i++) {
      const m = store.addMedicine('Tab. X 5 mg');
      store.updateMedicine(m.id, { dose: '0+0+1', duration: '30 days' });
      store.setPatient('name', `P${i}`);
      store.newRx();
    }
    expect(store.favourites()).toContain('Tab. X 5 mg');
    expect(store.drugSuggestions()[0]).toBe('Tab. X 5 mg');
    const again = store.addMedicine('Tab. X 5 mg');
    expect(again).toMatchObject({ dose: '0+0+1', duration: '30 days' });
    expect(store.history().length).toBe(2);
  });

  it('does not archive an empty prescription', () => {
    store.newRx();
    expect(store.history().length).toBe(0);
  });

  it('saves and applies templates without duplicating medicines', () => {
    store.setField('diagnosis', 'URTI');
    store.addMedicine('Tab. Cetirizine 10 mg');
    const tpl = store.saveTemplate('Cold');
    store.newRx();
    store.addMedicine('Tab. Cetirizine 10 mg');
    store.applyTemplate(tpl);
    expect(store.rx().diagnosis).toBe('URTI');
    expect(store.rx().medicines.length).toBe(1);
  });

  it('repeats a past prescription for a new visit', () => {
    store.setPatient('name', 'Karim');
    store.addMedicine('Tab. Amlodipine 5 mg');
    const old = store.rx();
    store.repeat(old);
    expect(store.rx().id).not.toBe(old.id);
    expect(store.rx().patient.name).toBe('Karim');
    expect(store.rx().medicines[0].id).not.toBe(old.medicines[0].id);
  });

  it('auto-saves the draft', () => {
    store.setPatient('name', 'Draft person');
    TestBed.tick();
    expect(localStorage.getItem('rx.draft.v3')).toContain('Draft person');
  });

  it('gives every new prescription the next number of the day', () => {
    const first = store.rx().rxNo;
    expect(first).toMatch(/^[A-Z0-9]{3}-\d{6}-001$/);
    store.setPatient('name', 'A');
    store.newRx();
    expect(store.rx().rxNo).toMatch(/-002$/);
    expect(store.rx().rxNo.slice(0, 3)).toBe(first.slice(0, 3));
  });

  it('migrates a v2 draft and history without losing anything (v2 keys stay)', () => {
    localStorage.clear();
    TestBed.resetTestingModule();
    const v2draft = { id: 'rx_old', date: '2026-01-02', patient: { name: 'Old patient', age: '40 y', sex: 'M', weight: '61 kg', phone: '', id: 'P9' },
      complaints: 'Cough', history: '', examination: '', investigations: 'CBC, X-ray chest P/A', diagnosis: 'URTI',
      medicines: [{ id: 'm1', name: 'Tab. Cetirizine 10 mg', dose: '0+0+1', timing: '', duration: '7 days', note: 'at night' }],
      advice: 'Rest', followUp: '', updatedAt: 1 };
    localStorage.setItem('rx.draft.v2', JSON.stringify(v2draft));
    localStorage.setItem('rx.history.v2', JSON.stringify([v2draft]));
    const s2 = TestBed.inject(RxStore);
    const rx = s2.rx();
    expect(rx.patient).toMatchObject({ name: 'Old patient', age: '40 y', id: 'P9' });
    expect(rx.vitals.weightKg).toBe('61');
    expect(rx.investigations.map((i) => i.name)).toEqual(['CBC', 'X-ray chest P/A']);
    expect(rx.medicines[0]).toMatchObject({ name: 'Tab. Cetirizine 10 mg', note: 'at night', chips: [], unit: '' });
    expect(s2.history().length).toBe(1);
    expect(JSON.parse(localStorage.getItem('rx.draft.v2')!)).toEqual(v2draft);
    expect(localStorage.getItem('rx.schema')).toBe('3');
  });

  it('records investigations with instructions and toggles medicine chips', () => {
    const inv = store.addInvestigation('S. ferritin', 'after 3 months');
    expect(store.rx().investigations[0]).toMatchObject({ id: inv.id, name: 'S. ferritin', instruction: 'after 3 months' });
    const m = store.addMedicine('Syr. Napa 120 mg/5 ml');
    store.toggleChip(m.id, 'Continue');
    store.toggleChip(m.id, 'Shake well');
    store.toggleChip(m.id, 'Continue');
    expect(store.rx().medicines[0].chips).toEqual(['Shake well']);
  });
});
