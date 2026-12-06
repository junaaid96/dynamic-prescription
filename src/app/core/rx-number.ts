/**
 * Collision-safe prescription numbers without a server:
 *   <DEVICE>-<YYMMDD>-<NNN>   e.g. K7Q-261207-003
 * DEVICE is a random 3-character code made once per browser (editable), so two
 * devices never produce the same number; the counter restarts every day, so the
 * number also tells you the date and the visit order of that day.
 */
export interface RxCounter { prefix: string; day: string; seq: number }

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O, 1/I/L

export function randomPrefix(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 3; i++) s += ALPHABET[Math.floor(rand() * ALPHABET.length) % ALPHABET.length];
  return s;
}

export function cleanPrefix(p: string): string {
  return (p ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

/** "2026-12-07" → "261207" */
export function dayCode(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  return m ? `${m[1].slice(2)}${m[2]}${m[3]}` : '000000';
}

export function formatRxNo(prefix: string, isoDate: string, seq: number): string {
  return `${cleanPrefix(prefix) || 'RX'}-${dayCode(isoDate)}-${String(seq).padStart(3, '0')}`;
}

/** Next number for a prescription dated `isoDate`, plus the updated counter. */
export function nextRxNumber(counter: RxCounter, isoDate: string): { rxNo: string; counter: RxCounter } {
  const day = dayCode(isoDate);
  const seq = counter.day === day ? counter.seq + 1 : 1;
  return { rxNo: formatRxNo(counter.prefix, isoDate, seq), counter: { ...counter, day, seq } };
}

/** Make sure the counter never re-issues a number already used (e.g. after importing a backup). */
export function bumpPastExisting(counter: RxCounter, used: string[]): RxCounter {
  let next = counter;
  for (const n of used) {
    const m = /^([A-Z0-9]+)-(\d{6})-(\d+)$/.exec(n ?? '');
    if (!m || m[1] !== cleanPrefix(counter.prefix)) continue;
    if (m[2] === next.day && Number(m[3]) > next.seq) next = { ...next, seq: Number(m[3]) };
    if (m[2] > next.day) next = { ...next, day: m[2], seq: Number(m[3]) };
  }
  return next;
}
