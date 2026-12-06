import { BackupData, makeBackup, mergeBackup, validateBackup } from './backup';
import { createPad } from './pad.model';
import { emptyMedicine, emptyRx } from './rx.model';
import { defaultSettings } from './settings.model';

function data(patch: Partial<BackupData> = {}): BackupData {
  const pad = createPad({ id: 'pad_1' });
  const rx = { ...emptyRx(), id: 'rx_1', rxNo: 'AAA-261207-001', updatedAt: 10 };
  rx.patient.name = 'Jaira';
  rx.medicines = [emptyMedicine({ name: 'Syr. Napa', chips: ['Continue'] })];
  return {
    pads: { pads: [pad], activeId: pad.id }, draft: rx, history: [rx], templates: [], usage: {},
    settings: defaultSettings(), images: { signature: null, stamp: null }, customDrugs: [], ...patch,
  };
}

describe('backup', () => {
  it('round-trips through JSON', () => {
    const file = makeBackup(data(), 3, new Date('2026-12-07T00:00:00Z'));
    const res = validateBackup(JSON.stringify(file));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.summary).toMatchObject({ pads: 1, history: 1, templates: 0, exportedAt: '2026-12-07T00:00:00.000Z' });
    expect(res.data.history[0].patient.name).toBe('Jaira');
    expect(res.data.history[0].medicines[0].chips).toEqual(['Continue']);
  });

  it('rejects junk with clear reasons', () => {
    expect(validateBackup('not json')).toEqual({ ok: false, errors: ['This file is not valid JSON.'] });
    expect(validateBackup({ format: 'other', version: 1, data: {} }).ok).toBe(false);
    const newer = validateBackup({ format: 'dynamic-prescription-backup', version: 99, data: {} });
    expect(newer.ok).toBe(false);
    if (!newer.ok) expect(newer.errors[0]).toContain('newer version');
    expect(validateBackup({ format: 'dynamic-prescription-backup', version: 1, data: {} }).ok).toBe(false);
  });

  it('skips invalid items but keeps the valid ones', () => {
    const file = makeBackup(data(), 3);
    (file.data.history as unknown[]).push({ nope: true });
    (file.data.pads.pads as unknown[]).push({ id: 'bad', widthMm: -1 });
    const res = validateBackup(JSON.parse(JSON.stringify(file)));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.summary.history).toBe(1);
      expect(res.summary.pads).toBe(1);
      expect(res.warnings.length).toBe(2);
    }
  });

  it('merges by id, newest prescription wins, current settings stay', () => {
    const current = data();
    const incomingRx = { ...current.history[0], updatedAt: 99, diagnosis: 'Thalassaemia' };
    const other = { ...emptyRx(), id: 'rx_2', updatedAt: 50 };
    const incoming = data({ history: [incomingRx, other], pads: { pads: [createPad({ id: 'pad_2' })], activeId: 'pad_2' },
      customDrugs: [{ brand: 'Ambon', generic: 'Ambroxol', strength: '', form: 'Syrup', company: '' }] });
    incoming.settings.print.lang = 'bn';
    const m = mergeBackup(current, incoming);
    expect(m.history.map((h) => h.id)).toEqual(['rx_1', 'rx_2']);
    expect(m.history[0].diagnosis).toBe('Thalassaemia');
    expect(m.pads.pads.map((p) => p.id)).toEqual(['pad_1', 'pad_2']);
    expect(m.pads.activeId).toBe('pad_1');
    expect(m.settings.print.lang).toBe('en');
    expect(m.customDrugs).toHaveLength(1);
  });
});
