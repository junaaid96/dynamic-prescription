import { bumpPastExisting, cleanPrefix, dayCode, formatRxNo, nextRxNumber, randomPrefix } from './rx-number';

describe('prescription numbers', () => {
  it('formats device-date-sequence numbers', () => {
    expect(dayCode('2026-12-07')).toBe('261207');
    expect(formatRxNo('k7q', '2026-12-07', 3)).toBe('K7Q-261207-003');
    expect(formatRxNo('', '2026-12-07', 12)).toBe('RX-261207-012');
  });

  it('increments within a day and restarts on a new day', () => {
    let c = { prefix: 'K7Q', day: '', seq: 0 };
    const a = nextRxNumber(c, '2026-12-07'); c = a.counter;
    const b = nextRxNumber(c, '2026-12-07'); c = b.counter;
    const d = nextRxNumber(c, '2026-12-08');
    expect([a.rxNo, b.rxNo, d.rxNo]).toEqual(['K7Q-261207-001', 'K7Q-261207-002', 'K7Q-261208-001']);
  });

  it('never collides across devices with different prefixes', () => {
    const one = nextRxNumber({ prefix: 'AAA', day: '', seq: 0 }, '2026-12-07').rxNo;
    const two = nextRxNumber({ prefix: 'BBB', day: '', seq: 0 }, '2026-12-07').rxNo;
    expect(one).not.toBe(two);
  });

  it('skips past numbers already used (e.g. after a backup import)', () => {
    const c = bumpPastExisting({ prefix: 'K7Q', day: '261207', seq: 1 }, ['K7Q-261207-009', 'ZZZ-261207-050', 'junk']);
    expect(nextRxNumber(c, '2026-12-07').rxNo).toBe('K7Q-261207-010');
  });

  it('makes readable random device codes and cleans user input', () => {
    const p = randomPrefix(() => 0.5);
    expect(p).toMatch(/^[2-9A-HJKMNP-Z]{3}$/);
    expect(cleanPrefix(' dr-1 ')).toBe('DR1');
  });
});
