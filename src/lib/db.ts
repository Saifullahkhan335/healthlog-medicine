/**
 * SQLite schema and migrations.
 *
 * Everything lives on the device. Timestamps are epoch milliseconds; JSON-ish
 * columns (`conditions`, `times`, `days`, `notification_ids`) hold small arrays
 * encoded as JSON text.
 */

import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_NAME = 'healthlog.db';

const DATABASE_VERSION = 1;

const SCHEMA_V1 = `
CREATE TABLE profiles (
  id INTEGER PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  birth_year INTEGER,
  conditions TEXT NOT NULL DEFAULT '[]',
  tracked TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);

CREATE TABLE readings (
  id INTEGER PRIMARY KEY NOT NULL,
  profile_id INTEGER NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  metric TEXT NOT NULL,
  v1 REAL NOT NULL,
  v2 REAL,
  v3 REAL,
  context TEXT,
  note TEXT,
  taken_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX readings_by_metric ON readings (profile_id, metric, taken_at DESC);
CREATE INDEX readings_by_time ON readings (profile_id, taken_at DESC);

CREATE TABLE symptom_logs (
  id INTEGER PRIMARY KEY NOT NULL,
  profile_id INTEGER NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  symptom TEXT NOT NULL,
  severity INTEGER NOT NULL,
  note TEXT,
  taken_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX symptom_logs_by_time ON symptom_logs (profile_id, taken_at DESC);

CREATE TABLE medications (
  id INTEGER PRIMARY KEY NOT NULL,
  profile_id INTEGER NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dose TEXT,
  purpose TEXT,
  times TEXT NOT NULL DEFAULT '[]',
  days TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  reminders_enabled INTEGER NOT NULL DEFAULT 1,
  notification_ids TEXT NOT NULL DEFAULT '[]',
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE med_events (
  id INTEGER PRIMARY KEY NOT NULL,
  medication_id INTEGER NOT NULL REFERENCES medications (id) ON DELETE CASCADE,
  slot TEXT NOT NULL,
  due_at INTEGER NOT NULL,
  status TEXT NOT NULL,
  logged_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX med_events_slot ON med_events (medication_id, due_at);

CREATE TABLE reminders (
  id INTEGER PRIMARY KEY NOT NULL,
  profile_id INTEGER NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  target TEXT,
  label TEXT NOT NULL,
  time TEXT NOT NULL,
  days TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
  enabled INTEGER NOT NULL DEFAULT 1,
  notification_ids TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);

CREATE TABLE goals (
  id INTEGER PRIMARY KEY NOT NULL,
  profile_id INTEGER NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  metric TEXT NOT NULL,
  target_min REAL,
  target_max REAL
);
CREATE UNIQUE INDEX goals_metric ON goals (profile_id, metric);

CREATE TABLE prep_items (
  id INTEGER PRIMARY KEY NOT NULL,
  profile_id INTEGER NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
`;

export async function migrateDb(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`PRAGMA journal_mode = 'wal'; PRAGMA foreign_keys = ON;`);

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;

  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    await db.execAsync(SCHEMA_V1);
    await db.runAsync(
      `INSERT INTO profiles (id, name, conditions, tracked, created_at) VALUES (1, ?, '[]', '[]', ?)`,
      'Me',
      Date.now()
    );
    version = 1;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

/** Deletes every row while keeping the schema — used by "delete all my data". */
export async function wipeAllData(db: SQLiteDatabase): Promise<void> {
  await db.withExclusiveTransactionAsync(async (txn) => {
    await txn.execAsync(`
      DELETE FROM med_events;
      DELETE FROM medications;
      DELETE FROM readings;
      DELETE FROM symptom_logs;
      DELETE FROM reminders;
      DELETE FROM goals;
      DELETE FROM prep_items;
      UPDATE profiles SET conditions = '[]', tracked = '[]' WHERE id = 1;
    `);
  });
}

export function parseJsonArray<T>(value: string | null | undefined, fallback: T[]): T[] {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}
