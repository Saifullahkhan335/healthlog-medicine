import { doseCounts, nextDose, nextReminder, nextReminderAt } from '@/lib/schedule';
import { timeOfDayOn } from '@/lib/datetime';
import { makeDoseSlot, makeReminder } from '@/lib/__tests__/fixtures';

const NOW = new Date('2026-06-15T10:30:00').getTime();
const HOUR = 3_600_000;

describe('when a reminder next fires', () => {
  it('finds the next occurrence at the right time of day', () => {
    const at = nextReminderAt(makeReminder({ time: '08:00' }), NOW);
    expect(at).not.toBeNull();
    expect(at!).toBeGreaterThan(NOW);
    expect(new Date(at!).getHours()).toBe(8);
  });

  it('uses today when the time has not passed yet', () => {
    const at = nextReminderAt(makeReminder({ time: '20:00' }), NOW);
    expect(new Date(at!).getDate()).toBe(new Date(NOW).getDate());
  });

  it('lands on one of the selected weekdays', () => {
    const wanted = (new Date(NOW).getDay() + 3) % 7;
    const at = nextReminderAt(makeReminder({ days: [wanted] }), NOW);
    expect(at).not.toBeNull();
    expect(new Date(at!).getDay()).toBe(wanted);
  });

  it('never fires when switched off or with no days', () => {
    expect(nextReminderAt(makeReminder({ enabled: false }), NOW)).toBeNull();
    expect(nextReminderAt(makeReminder({ days: [] }), NOW)).toBeNull();
  });

  it('picks the soonest of several', () => {
    const midnight = timeOfDayOn(NOW, '00:00');
    const soonest = nextReminder(
      [makeReminder({ id: 3, time: '23:59' }), makeReminder({ id: 2, time: '00:01' })],
      midnight
    );
    expect(soonest?.reminder.id).toBe(2);
  });

  it('has nothing to report when every reminder is off', () => {
    expect(nextReminder([makeReminder({ enabled: false })], NOW)).toBeNull();
    expect(nextReminder([], NOW)).toBeNull();
  });
});

describe('which dose to deal with next', () => {
  it('prefers an overdue dose over an upcoming one', () => {
    const chosen = nextDose(
      [makeDoseSlot(NOW + HOUR, 'pending', { id: 2 }), makeDoseSlot(NOW - HOUR, 'pending', { id: 1 })],
      NOW
    );
    expect(chosen?.medication.id).toBe(1);
  });

  it('skips doses that are already logged', () => {
    const chosen = nextDose(
      [makeDoseSlot(NOW - HOUR, 'taken', { id: 1 }), makeDoseSlot(NOW + HOUR, 'pending', { id: 2 })],
      NOW
    );
    expect(chosen?.medication.id).toBe(2);
  });

  it('returns nothing once the day is settled', () => {
    expect(
      nextDose([makeDoseSlot(NOW - HOUR, 'taken'), makeDoseSlot(NOW + HOUR, 'skipped')], NOW)
    ).toBeNull();
    expect(nextDose([], NOW)).toBeNull();
  });
});

describe('counting today’s doses', () => {
  it('separates due from still-upcoming', () => {
    expect(
      doseCounts(
        [
          makeDoseSlot(NOW - 2 * HOUR, 'taken'),
          makeDoseSlot(NOW - HOUR, 'pending'),
          makeDoseSlot(NOW + HOUR, 'pending'),
          makeDoseSlot(NOW - HOUR / 2, 'skipped'),
        ],
        NOW
      )
    ).toEqual({ total: 4, taken: 1, skipped: 1, due: 1, upcoming: 1 });
  });

  it('is zeroed for a day with no medication', () => {
    expect(doseCounts([], NOW)).toEqual({ total: 0, taken: 0, skipped: 0, due: 0, upcoming: 0 });
  });
});
