import type { SQLiteDatabase } from 'expo-sqlite';

import { adherenceBetween } from '@/data/medications';
import { addDays, endOfDay, startOfDay, timeOfDayOn } from '@/lib/datetime';

const NOW = new Date('2026-06-15T10:30:00').getTime();
const FROM = startOfDay(addDays(NOW, -29));
const TO = endOfDay(NOW);

function medicationRow(createdAt: number) {
  return {
    id: 1,
    name: 'Amlodipine',
    dose: '5 mg',
    purpose: null,
    times: JSON.stringify(['08:00', '20:00']),
    days: JSON.stringify([0, 1, 2, 3, 4, 5, 6]),
    reminders_enabled: 1,
    notification_ids: '[]',
    archived: 0,
    created_at: createdAt,
  };
}

/** Just enough of the database for `adherenceBetween`: one medication and its dose log. */
function fakeDb(createdAt: number, events: { medication_id: number; due_at: number; status: string }[] = []) {
  return {
    getAllAsync: async (sql: string) => (sql.includes('FROM medications') ? [medicationRow(createdAt)] : events),
  } as unknown as SQLiteDatabase;
}

describe('medication adherence', () => {
  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('does not count doses from before the medication was added', async () => {
    const addedThisMorning = timeOfDayOn(NOW, '09:00');
    const result = await adherenceBetween(fakeDb(addedThisMorning), FROM, TO);

    // Only tonight's dose is on the schedule, and it is not due yet.
    expect(result.scheduled).toBe(1);
    expect(result.missed).toBe(0);
    expect(result.rate).toBeNull();
  });

  it('still counts an earlier dose the user actually logged', async () => {
    const addedThisMorning = timeOfDayOn(NOW, '09:00');
    const morningDose = timeOfDayOn(NOW, '08:00');
    const result = await adherenceBetween(
      fakeDb(addedThisMorning, [{ medication_id: 1, due_at: morningDose, status: 'taken' }]),
      FROM,
      TO
    );

    expect(result.taken).toBe(1);
    expect(result.rate).toBe(1);
  });

  it('counts every unlogged past dose since the day it was added', async () => {
    const addedTenDaysAgo = startOfDay(addDays(NOW, -10));
    const result = await adherenceBetween(fakeDb(addedTenDaysAgo), FROM, TO);

    // Ten full days of two doses, plus this morning's; tonight's is still ahead.
    expect(result.missed).toBe(21);
    expect(result.scheduled).toBe(22);
    expect(result.rate).toBe(0);
  });
});
