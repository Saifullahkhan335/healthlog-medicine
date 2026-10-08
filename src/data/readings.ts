import type { SQLiteDatabase } from 'expo-sqlite';

import { CURRENT_PROFILE_ID } from '@/data/profile';
import { notifyDataChanged, useQuery } from '@/data/store';
import { rangeStart, type RangeKey } from '@/lib/datetime';
import {
  classifyReading,
  isMetricKey,
  type FieldKey,
  type MetricKey,
  type RangeLevel,
} from '@/lib/metrics';

export type Reading = {
  id: number;
  metric: MetricKey;
  v1: number;
  v2: number | null;
  v3: number | null;
  context: string | null;
  note: string | null;
  takenAt: number;
  createdAt: number;
};

export type ReadingInput = {
  metric: MetricKey;
  v1: number;
  v2?: number | null;
  v3?: number | null;
  context?: string | null;
  note?: string | null;
  takenAt: number;
};

type ReadingRow = {
  id: number;
  metric: string;
  v1: number;
  v2: number | null;
  v3: number | null;
  context: string | null;
  note: string | null;
  taken_at: number;
  created_at: number;
};

function toReading(row: ReadingRow): Reading {
  return {
    id: row.id,
    metric: isMetricKey(row.metric) ? row.metric : 'bp',
    v1: row.v1,
    v2: row.v2,
    v3: row.v3,
    context: row.context,
    note: row.note,
    takenAt: row.taken_at,
    createdAt: row.created_at,
  };
}

export function readingValues(reading: Reading): Partial<Record<FieldKey, number | null>> {
  return { v1: reading.v1, v2: reading.v2, v3: reading.v3 };
}

export function readingLevel(reading: Reading): RangeLevel | null {
  return classifyReading(reading.metric, readingValues(reading), reading.context);
}

export async function insertReading(db: SQLiteDatabase, input: ReadingInput): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO readings (profile_id, metric, v1, v2, v3, context, note, taken_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    CURRENT_PROFILE_ID,
    input.metric,
    input.v1,
    input.v2 ?? null,
    input.v3 ?? null,
    input.context ?? null,
    input.note?.trim() || null,
    input.takenAt,
    Date.now()
  );
  notifyDataChanged();
  return result.lastInsertRowId;
}

export async function updateReading(
  db: SQLiteDatabase,
  id: number,
  input: ReadingInput
): Promise<void> {
  await db.runAsync(
    `UPDATE readings SET metric = ?, v1 = ?, v2 = ?, v3 = ?, context = ?, note = ?, taken_at = ?
     WHERE id = ?`,
    input.metric,
    input.v1,
    input.v2 ?? null,
    input.v3 ?? null,
    input.context ?? null,
    input.note?.trim() || null,
    input.takenAt,
    id
  );
  notifyDataChanged();
}

export async function deleteReading(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM readings WHERE id = ?', id);
  notifyDataChanged();
}

export async function getReading(db: SQLiteDatabase, id: number): Promise<Reading | null> {
  const row = await db.getFirstAsync<ReadingRow>('SELECT * FROM readings WHERE id = ?', [id]);
  return row ? toReading(row) : null;
}

export async function listReadings(
  db: SQLiteDatabase,
  options: { metric?: MetricKey; from?: number; to?: number; limit?: number } = {}
): Promise<Reading[]> {
  const where: string[] = ['profile_id = ?'];
  const params: (number | string)[] = [CURRENT_PROFILE_ID];

  if (options.metric) {
    where.push('metric = ?');
    params.push(options.metric);
  }
  if (options.from !== undefined) {
    where.push('taken_at >= ?');
    params.push(options.from);
  }
  if (options.to !== undefined) {
    where.push('taken_at <= ?');
    params.push(options.to);
  }

  const limit = options.limit ? ` LIMIT ${Math.max(1, Math.floor(options.limit))}` : '';
  const rows = await db.getAllAsync<ReadingRow>(
    `SELECT * FROM readings WHERE ${where.join(' AND ')} ORDER BY taken_at DESC, id DESC${limit}`,
    params
  );
  return rows.map(toReading);
}

export async function latestReadingFor(
  db: SQLiteDatabase,
  metric: MetricKey
): Promise<Reading | null> {
  const row = await db.getFirstAsync<ReadingRow>(
    `SELECT * FROM readings WHERE profile_id = ? AND metric = ? ORDER BY taken_at DESC, id DESC LIMIT 1`,
    [CURRENT_PROFILE_ID, metric]
  );
  return row ? toReading(row) : null;
}

/** One newest reading per metric, for the dashboard grid. */
export async function latestPerMetric(
  db: SQLiteDatabase
): Promise<Partial<Record<MetricKey, Reading>>> {
  const rows = await db.getAllAsync<ReadingRow>(
    `SELECT r.* FROM readings r
     JOIN (
       SELECT metric, MAX(taken_at) AS taken_at FROM readings WHERE profile_id = ? GROUP BY metric
     ) newest ON newest.metric = r.metric AND newest.taken_at = r.taken_at
     WHERE r.profile_id = ?
     GROUP BY r.metric`,
    [CURRENT_PROFILE_ID, CURRENT_PROFILE_ID]
  );
  const result: Partial<Record<MetricKey, Reading>> = {};
  for (const row of rows) {
    const reading = toReading(row);
    result[reading.metric] = reading;
  }
  return result;
}

export async function countReadings(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ total: number }>(
    'SELECT COUNT(*) AS total FROM readings WHERE profile_id = ?',
    [CURRENT_PROFILE_ID]
  );
  return row?.total ?? 0;
}

export async function firstReadingTime(db: SQLiteDatabase): Promise<number | null> {
  const row = await db.getFirstAsync<{ earliest: number | null }>(
    'SELECT MIN(taken_at) AS earliest FROM readings WHERE profile_id = ?',
    [CURRENT_PROFILE_ID]
  );
  return row?.earliest ?? null;
}

/** Distinct local days with at least one reading or symptom, for streaks. */
export async function loggedDayTimestamps(db: SQLiteDatabase, since: number): Promise<number[]> {
  const rows = await db.getAllAsync<{ taken_at: number }>(
    `SELECT taken_at FROM readings WHERE profile_id = ? AND taken_at >= ?
     UNION ALL
     SELECT taken_at FROM symptom_logs WHERE profile_id = ? AND taken_at >= ?`,
    [CURRENT_PROFILE_ID, since, CURRENT_PROFILE_ID, since]
  );
  return rows.map((row) => row.taken_at);
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useReadings(metric: MetricKey, range: RangeKey) {
  return useQuery(`readings:${metric}:${range}`, (db) =>
    listReadings(db, { metric, from: rangeStart(range) })
  );
}

export function useAllReadings(range: RangeKey) {
  return useQuery(`readings:all:${range}`, (db) => listReadings(db, { from: rangeStart(range) }));
}

export function useLatestPerMetric() {
  return useQuery('readings:latest-per-metric', latestPerMetric);
}

export function useRecentReadings(limit = 8) {
  return useQuery(`readings:recent:${limit}`, (db) => listReadings(db, { limit }));
}

export function useReading(id: number | null) {
  return useQuery(`reading:${id ?? 'none'}`, async (db) => (id ? getReading(db, id) : null));
}

export function useLoggedDays(range: RangeKey) {
  return useQuery(`logged-days:${range}`, (db) => loggedDayTimestamps(db, rangeStart(range)));
}
