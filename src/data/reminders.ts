import type { SQLiteDatabase } from 'expo-sqlite';

import { CURRENT_PROFILE_ID } from '@/data/profile';
import { notifyDataChanged, useQuery } from '@/data/store';
import { parseJsonArray } from '@/lib/db';
import {
  cancelNotifications,
  requestNotificationPermission,
  scheduleRecurring,
} from '@/lib/notifications';

export type ReminderKind = 'metric' | 'symptom' | 'custom';

export type Reminder = {
  id: number;
  kind: ReminderKind;
  /** Metric key for `kind: 'metric'`, otherwise null. */
  target: string | null;
  label: string;
  time: string;
  days: number[];
  enabled: boolean;
  notificationIds: string[];
};

export type ReminderInput = {
  kind: ReminderKind;
  target?: string | null;
  label: string;
  time: string;
  days: number[];
  enabled: boolean;
};

type ReminderRow = {
  id: number;
  kind: string;
  target: string | null;
  label: string;
  time: string;
  days: string;
  enabled: number;
  notification_ids: string;
};

function toReminder(row: ReminderRow): Reminder {
  return {
    id: row.id,
    kind: (row.kind as ReminderKind) ?? 'custom',
    target: row.target,
    label: row.label,
    time: row.time,
    days: parseJsonArray<number>(row.days, [0, 1, 2, 3, 4, 5, 6]),
    enabled: row.enabled === 1,
    notificationIds: parseJsonArray<string>(row.notification_ids, []),
  };
}

function reminderUrl(reminder: { kind: ReminderKind; target?: string | null }): string {
  if (reminder.kind === 'metric' && reminder.target) return `/log/${reminder.target}`;
  if (reminder.kind === 'symptom') return '/log/symptom';
  return '/';
}

function reminderBody(reminder: { kind: ReminderKind; label: string }): string {
  return reminder.kind === 'custom' ? reminder.label : `Tap to log it now — takes a few seconds.`;
}

export async function listReminders(db: SQLiteDatabase): Promise<Reminder[]> {
  const rows = await db.getAllAsync<ReminderRow>(
    'SELECT * FROM reminders WHERE profile_id = ? ORDER BY time ASC, id ASC',
    [CURRENT_PROFILE_ID]
  );
  return rows.map(toReminder);
}

/** Schedules (or clears) the OS notifications behind a stored reminder. */
async function applySchedule(db: SQLiteDatabase, reminder: Reminder): Promise<void> {
  await cancelNotifications(reminder.notificationIds);

  let ids: string[] = [];
  if (reminder.enabled && reminder.days.length > 0) {
    ids = await scheduleRecurring({
      title: reminder.label,
      body: reminderBody(reminder),
      url: reminderUrl(reminder),
      time: reminder.time,
      days: reminder.days,
    });
  }

  await db.runAsync(
    'UPDATE reminders SET notification_ids = ? WHERE id = ?',
    JSON.stringify(ids),
    reminder.id
  );
}

export async function insertReminder(db: SQLiteDatabase, input: ReminderInput): Promise<number> {
  if (input.enabled) await requestNotificationPermission();

  const result = await db.runAsync(
    `INSERT INTO reminders (profile_id, kind, target, label, time, days, enabled, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    CURRENT_PROFILE_ID,
    input.kind,
    input.target ?? null,
    input.label.trim(),
    input.time,
    JSON.stringify(input.days),
    input.enabled ? 1 : 0,
    Date.now()
  );

  const id = result.lastInsertRowId;
  await applySchedule(db, { ...input, target: input.target ?? null, id, notificationIds: [] });
  notifyDataChanged();
  return id;
}

export async function updateReminder(
  db: SQLiteDatabase,
  id: number,
  input: ReminderInput
): Promise<void> {
  if (input.enabled) await requestNotificationPermission();

  const existing = await db.getFirstAsync<ReminderRow>('SELECT * FROM reminders WHERE id = ?', [id]);
  await db.runAsync(
    `UPDATE reminders SET kind = ?, target = ?, label = ?, time = ?, days = ?, enabled = ? WHERE id = ?`,
    input.kind,
    input.target ?? null,
    input.label.trim(),
    input.time,
    JSON.stringify(input.days),
    input.enabled ? 1 : 0,
    id
  );
  await applySchedule(db, {
    ...input,
    target: input.target ?? null,
    id,
    notificationIds: parseJsonArray<string>(existing?.notification_ids, []),
  });
  notifyDataChanged();
}

export async function setReminderEnabled(
  db: SQLiteDatabase,
  id: number,
  enabled: boolean
): Promise<void> {
  if (enabled) await requestNotificationPermission();
  const row = await db.getFirstAsync<ReminderRow>('SELECT * FROM reminders WHERE id = ?', [id]);
  if (!row) return;
  await db.runAsync('UPDATE reminders SET enabled = ? WHERE id = ?', enabled ? 1 : 0, id);
  await applySchedule(db, { ...toReminder(row), enabled });
  notifyDataChanged();
}

export async function deleteReminder(db: SQLiteDatabase, id: number): Promise<void> {
  const row = await db.getFirstAsync<ReminderRow>('SELECT * FROM reminders WHERE id = ?', [id]);
  if (row) await cancelNotifications(parseJsonArray<string>(row.notification_ids, []));
  await db.runAsync('DELETE FROM reminders WHERE id = ?', id);
  notifyDataChanged();
}

/**
 * Re-creates every OS notification from the stored reminders. Called when the
 * user grants permission later, or after data is wiped, so the two never drift.
 */
export async function rescheduleAllReminders(db: SQLiteDatabase): Promise<void> {
  const reminders = await listReminders(db);
  for (const reminder of reminders) {
    await applySchedule(db, reminder);
  }
}

export function useReminders() {
  return useQuery('reminders', listReminders);
}
