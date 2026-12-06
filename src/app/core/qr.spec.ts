import { initials, parsePayload, qrPayload, verifyPayload } from './qr';
import { emptyMedicine, emptyRx } from './rx.model';

function rx() {
  const r = { ...emptyRx(), rxNo: 'K7Q-261207-003', date: '2026-12-07' };
  r.patient.name = 'Jaira Hoorain Anabia';
  r.medicines = [emptyMedicine({ name: 'Syr. Napa 120 mg/5 ml', qty: '5', unit: 'ml', dose: '1+1+1' })];
  return r;
}

describe('QR verification payload', () => {
  it('is compact and parseable', async () => {
    const p = await qrPayload(rx(), 'A-12345');
    expect(p).toMatch(/^RX1\|K7Q-261207-003\|20261207\|JHA\|A-12345\|[0-9a-f]{12}$/);
    expect(parsePayload(p)).toMatchObject({ rxNo: 'K7Q-261207-003', date: '2026-12-07', initials: 'JHA' });
    expect(initials(' ')).toBe('');
  });

  it('verifies against saved prescriptions and detects changes', async () => {
    const saved = rx();
    const p = await qrPayload(saved, 'A-12345');
    expect((await verifyPayload(p, [saved], 'A-12345')).status).toBe('match');
    const edited = { ...saved, medicines: [{ ...saved.medicines[0], qty: '10' }] };
    expect((await verifyPayload(p, [edited], 'A-12345')).status).toBe('changed');
    expect((await verifyPayload(p, [], 'A-12345')).status).toBe('unknown');
    expect((await verifyPayload('hello', [saved], '')).status).toBe('invalid');
  });
});
