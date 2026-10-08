import {
  addDays,
  dayKey,
  describeDays,
  endOfDay,
  parseTimeOfDay,
  rangeStart,
  relativeDay,
  relativeTime,
  serializeTimeOfDay,
  startOfDay,
  timeOfDayOn,
} from '@/lib/datetime';
import { DAY } from '@/lib/__tests__/fixtures';

const NOW = new Date('2026-06-15T10:30:00').getTime();

describe('times of day', () => {
  it('round-trips "HH:MM"', () => {
    expect(parseTimeOfDay('08:30')).toEqual({ hour: 8, minute: 30 });
    expect(serializeTimeOfDay({ hour: 8, minute: 30 })).toBe('08:30');
    expect(serializeTimeOfDay({ hour: 20, minute: 5 })).toBe('20:05');
  });

  it('clamps and falls back rather than throwing on bad input', () => {
    expect(parseTimeOfDay('nonsense')).toEqual({ hour: 8, minute: 0 });
    expect(parseTimeOfDay('99:99')).toEqual({ hour: 23, minute: 59 });
  });

  it('resolves to the right local instant on a given day', () => {
    const at = timeOfDayOn(NOW, '07:15');
    expect(new Date(at).getHours()).toBe(7);
    expect(new Date(at).getMinutes()).toBe(15);
    expect(dayKey(at)).toBe(dayKey(NOW));
  });
});

describe('day boundaries', () => {
  it('brackets the local day', () => {
    expect(new Date(startOfDay(NOW)).getHours()).toBe(0);
    expect(new Date(endOfDay(NOW)).getHours()).toBe(23);
    expect(dayKey(startOfDay(NOW))).toBe(dayKey(endOfDay(NOW)));
  });

  it('steps by calendar days, not fixed 24-hour blocks', () => {
    const next = addDays(startOfDay(NOW), 1);
    expect(new Date(next).getHours()).toBe(0);
    expect(new Date(next).getDate()).toBe(new Date(NOW).getDate() + 1);
  });

  it('formats a stable local day key', () => {
    expect(dayKey(new Date('2026-01-05T23:59:00').getTime())).toBe('2026-01-05');
  });
});

describe('relative wording', () => {
  it('names the recent days', () => {
    expect(relativeDay(NOW, NOW)).toBe('Today');
    expect(relativeDay(NOW - DAY, NOW)).toBe('Yesterday');
    expect(relativeDay(NOW + DAY, NOW)).toBe('Tomorrow');
  });

  it('describes elapsed time in the largest sensible unit', () => {
    expect(relativeTime(NOW - 30_000, NOW)).toBe('just now');
    expect(relativeTime(NOW - 5 * 60_000, NOW)).toBe('5 min ago');
    expect(relativeTime(NOW - 3_600_000, NOW)).toBe('1 hour ago');
    expect(relativeTime(NOW - 2 * 3_600_000, NOW)).toBe('2 hours ago');
    expect(relativeTime(NOW - 3 * DAY, NOW)).toBe('3 days ago');
    expect(relativeTime(NOW - 70 * DAY, NOW)).toBe('2 months ago');
  });
});

describe('ranges', () => {
  it('starts ranges on a day boundary so queries are stable', () => {
    expect(rangeStart('7d', NOW)).toBe(startOfDay(addDays(NOW, -6)));
    expect(rangeStart('30d', NOW)).toBe(startOfDay(addDays(NOW, -29)));
    expect(rangeStart('all', NOW)).toBe(0);
  });
});

describe('describing a weekday set', () => {
  it('uses shorthand where there is one', () => {
    expect(describeDays([0, 1, 2, 3, 4, 5, 6])).toBe('Every day');
    expect(describeDays([1, 2, 3, 4, 5])).toBe('Weekdays');
    expect(describeDays([0, 6])).toBe('Weekends');
  });

  it('lists days in week order regardless of input order', () => {
    expect(describeDays([3, 1])).toBe('Mon, Wed');
    expect(describeDays([6, 0, 3])).toBe('Sun, Wed, Sat');
  });

  it('handles an empty set', () => {
    expect(describeDays([])).toBe('Never');
  });
});
