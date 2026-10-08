import type { SQLiteDatabase } from 'expo-sqlite';

import { CURRENT_PROFILE_ID } from '@/data/profile';
import { notifyDataChanged, useQuery } from '@/data/store';
import { addDays, dayKey, startOfDay, timeOfDayOn } from '@/lib/datetime';
import { parseJsonArray } from '@/lib/db';

export type Medication = {
  id: number;
  name: string;
  dose: string | null;
  purpose: string | null;
  /** Dose times as "HH:MM", ascending. */
  times: string[];
  /** Weekdays the medication is taken, 0 = Sunday. */
  days: number[];
  remindersEnabled: boolean;
  notificationIds: string[];
  archived: boolean;
  /** When it was added. Doses scheduled before then never count as missed. */
  createdAt: number;
};

export type MedicationInput = {
  name: string;
  dose?: string | null;
  purpose?: string | null;
  times: string[];
  days: number[];
  remindersEnabled: boolean;
};

export type DoseStatus = 'taken' | 'skipped' | 'pending';

export type DoseSlot = {
  medication: Medication;
  slot: string;
  dueAt: number;
  status: DoseStatus;
};

type MedicationRow = {
  id: number;
  name: string;
  dose: string | null;
  purpose: string | null;
  times: string;
  days: string;
  reminders_enabled: number;
  notification_ids: string;
  archived: number;
  created_at: number;
};

function toMedication(row: MedicationRow): Medication {
  return {
    id: row.id,
    name: row.name,
    dose: row.dose,
    purpose: row.purpose,
    times: parseJsonArray<string>(row.times, []).slice().sort(),
    days: parseJsonArray<number>(row.days, [0, 1, 2, 3, 4, 5, 6]),
    remindersEnabled: row.reminders_enabled === 1,
    notificationIds: parseJsonArray<string>(row.notification_ids, []),
    archived: row.archived === 1,
    createdAt: row.created_at,
  };
}

export async function listMedications(
  db: SQLiteDatabase,
  options: { includeArchived?: boolean } = {}
): Promise<Medication[]> {
  const rows = await db.getAllAsync<MedicationRow>(
    `SELECT * FROM medications WHERE profile_id = ?${
      options.includeArchived ? '' : ' AND archived = 0'
    } ORDER BY archived ASC, name COLLATE NOCASE ASC`,
    [CURRENT_PROFILE_ID]
  );
  return rows.map(toMedication);
}

export async function getMedication(db: SQLiteDatabase, id: number): Promise<Medication | null> {
  const row = await db.getFirstAsync<MedicationRow>('SELECT * FROM medications WHERE id = ?', [id]);
  return row ? toMedication(row) : null;
}

export async function insertMedication(
  db: SQLiteDatabase,
  input: MedicationInput
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO medications (profile_id, name, dose, purpose, times, days, reminders_enabled, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    CURRENT_PROFILE_ID,
    input.name.trim(),
    input.dose?.trim() || null,
    input.purpose?.trim() || null,
    JSON.stringify([...input.times].sort()),
    JSON.stringify(input.days),
    input.remindersEnabled ? 1 : 0,
    Date.now()
  );
  notifyDataChanged();
  return result.lastInsertRowId;
}

export async function updateMedication(
  db: SQLiteDatabase,
  id: number,
  input: MedicationInput
): Promise<void> {
  await db.runAsync(
    `UPDATE medications SET name = ?, dose = ?, purpose = ?, times = ?, days = ?, reminders_enabled = ?
     WHERE id = ?`,
    input.name.trim(),
    input.dose?.trim() || null,
    input.purpose?.trim() || null,
    JSON.stringify([...input.times].sort()),
    JSON.stringify(input.days),
    input.remindersEnabled ? 1 : 0,
    id
  );
  notifyDataChanged();
}

export async function setMedicationNotificationIds(
  db: SQLiteDatabase,
  id: number,
  ids: string[]
): Promise<void> {
  await db.runAsync('UPDATE medications SET notification_ids = ? WHERE id = ?', JSON.stringify(ids), id);
}

export async function setMedicationArchived(
  db: SQLiteDatabase,
  id: number,
  archived: boolean
): Promise<void> {
  await db.runAsync('UPDATE medications SET archived = ? WHERE id = ?', archived ? 1 : 0, id);
  notifyDataChanged();
}

export async function deleteMedication(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM medications WHERE id = ?', id);
  notifyDataChanged();
}

// ---------------------------------------------------------------------------
// Dose slots
// ---------------------------------------------------------------------------

/** Every dose due on the given day, with whatever was logged against it. */
export async function doseSlotsForDay(db: SQLiteDatabase, dayTs: number): Promise<DoseSlot[]> {
  const medications = await listMedications(db);
  const dayStart = startOfDay(dayTs);
  const weekday = new Date(dayStart).getDay();

  const events = await db.getAllAsync<{ medication_id: number; due_at: number; status: string }>(
    `SELECT medication_id, due_at, status FROM med_events WHERE due_at >= ? AND due_at < ?`,
    [dayStart, addDays(dayStart, 1)]
  );
  const logged = new Map(events.map((e) => [`${e.medication_id}:${e.due_at}`, e.status]));

  const slots: DoseSlot[] = [];
  for (const medication of medications) {
    if (!medication.days.includes(weekday)) continue;
    for (const slot of medication.times) {
      const dueAt = timeOfDayOn(dayStart, slot);
      const status = logged.get(`${medication.id}:${dueAt}`);
      slots.push({
        medication,
        slot,
        dueAt,
        status: status === 'taken' || status === 'skipped' ? status : 'pending',
      });
    }
  }
  return slots.sort((a, b) => a.dueAt - b.dueAt || a.medication.name.localeCompare(b.medication.name));
}

export async function setDoseStatus(
  db: SQLiteDatabase,
  slot: { medicationId: number; slot: string; dueAt: number },
  status: 'taken' | 'skipped'
): Promise<void> {
  await db.runAsync(
    `INSERT INTO med_events (medication_id, slot, due_at, status, logged_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (medication_id, due_at) DO UPDATE SET status = excluded.status, logged_at = excluded.logged_at`,
    slot.medicationId,
    slot.slot,
    slot.dueAt,
    status,
    Date.now()
  );
  notifyDataChanged();
}

export async function clearDoseStatus(
  db: SQLiteDatabase,
  slot: { medicationId: number; dueAt: number }
): Promise<void> {
  await db.runAsync('DELETE FROM med_events WHERE medication_id = ? AND due_at = ?', slot.medicationId, slot.dueAt);
  notifyDataChanged();
}

export type Adherence = {
  taken: number;
  skipped: number;
  missed: number;
  scheduled: number;
  /** Doses taken as a share of doses whose time has passed. */
  rate: number | null;
};

/**
 * Counts scheduled doses by walking each day in the window against the
 * medication's current schedule. Only slots already in the past count towards
 * the rate, so today's evening dose never shows up as missed.
 */
export async function adherenceBetween(
  db: SQLiteDatabase,
  from: number,
  to: number
): Promise<Adherence> {
  const medications = await listMedications(db, { includeArchived: true });
  const events = await db.getAllAsync<{ medication_id: number; due_at: number; status: string }>(
    `SELECT medication_id, due_at, status FROM med_events WHERE due_at >= ? AND due_at <= ?`,
    [from, to]
  );
  const logged = new Map(events.map((e) => [`${e.medication_id}:${e.due_at}`, e.status]));

  const now = Date.now();
  let taken = 0;
  let skipped = 0;
  let missed = 0;
  let scheduled = 0;

  // Walk calendar days rather than fixed 24-hour blocks so a clock change does
  // not shift a day's doses onto the wrong weekday.
  for (let day = startOfDay(from); day <= to; day = addDays(day, 1)) {
    const weekday = new Date(day).getDay();
    for (const medication of medications) {
      if (!medication.days.includes(weekday)) continue;
      for (const slot of medication.times) {
        const dueAt = timeOfDayOn(day, slot);
        if (dueAt < from || dueAt > to) continue;
        const status = logged.get(`${medication.id}:${dueAt}`);
        // A dose from before the medication was added can only be counted if
        // the user actually logged it; otherwise day one reads as 1% adherence.
        if (dueAt < medication.createdAt && !status) continue;
        scheduled += 1;
        if (status === 'taken') taken += 1;
        else if (status === 'skipped') skipped += 1;
        else if (dueAt < now) missed += 1;
      }
    }
  }

  const settled = taken + skipped + missed;
  return { taken, skipped, missed, scheduled, rate: settled > 0 ? taken / settled : null };
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useMedications(includeArchived = false) {
  return useQuery(`medications:${includeArchived}`, (db) => listMedications(db, { includeArchived }));
}

export function useMedication(id: number | null) {
  return useQuery(`medication:${id ?? 'none'}`, async (db) => (id ? getMedication(db, id) : null));
}

export function useDoseSlots(dayTs: number) {
  return useQuery(`doses:${dayKey(dayTs)}`, (db) => doseSlotsForDay(db, dayTs));
}

export function useAdherence(from: number, to: number) {
  return useQuery(`adherence:${from}:${to}`, (db) => adherenceBetween(db, from, to));
}
