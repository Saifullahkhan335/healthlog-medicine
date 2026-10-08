import type { SQLiteDatabase } from 'expo-sqlite';

import { CURRENT_PROFILE_ID } from '@/data/profile';
import { notifyDataChanged, useQuery } from '@/data/store';
import { rangeStart, type RangeKey } from '@/lib/datetime';

export type SymptomLog = {
  id: number;
  symptom: string;
  severity: number;
  note: string | null;
  takenAt: number;
};

type SymptomRow = {
  id: number;
  symptom: string;
  severity: number;
  note: string | null;
  taken_at: number;
};

function toLog(row: SymptomRow): SymptomLog {
  return {
    id: row.id,
    symptom: row.symptom,
    severity: row.severity,
    note: row.note,
    takenAt: row.taken_at,
  };
}

export async function insertSymptomLog(
  db: SQLiteDatabase,
  input: { symptom: string; severity: number; note?: string | null; takenAt: number }
): Promise<number> {
  const result = await db.runAsync(
    `INSERT INTO symptom_logs (profile_id, symptom, severity, note, taken_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    CURRENT_PROFILE_ID,
    input.symptom,
    Math.min(5, Math.max(1, Math.round(input.severity))),
    input.note?.trim() || null,
    input.takenAt,
    Date.now()
  );
  notifyDataChanged();
  return result.lastInsertRowId;
}

export async function deleteSymptomLog(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM symptom_logs WHERE id = ?', id);
  notifyDataChanged();
}

export async function listSymptomLogs(
  db: SQLiteDatabase,
  options: { from?: number; to?: number; symptom?: string; limit?: number } = {}
): Promise<SymptomLog[]> {
  const where = ['profile_id = ?'];
  const params: (number | string)[] = [CURRENT_PROFILE_ID];
  if (options.from !== undefined) {
    where.push('taken_at >= ?');
    params.push(options.from);
  }
  if (options.to !== undefined) {
    where.push('taken_at <= ?');
    params.push(options.to);
  }
  if (options.symptom) {
    where.push('symptom = ?');
    params.push(options.symptom);
  }
  const limit = options.limit ? ` LIMIT ${Math.max(1, Math.floor(options.limit))}` : '';
  const rows = await db.getAllAsync<SymptomRow>(
    `SELECT * FROM symptom_logs WHERE ${where.join(' AND ')} ORDER BY taken_at DESC, id DESC${limit}`,
    params
  );
  return rows.map(toLog);
}

/** Symptoms the user logs most, surfaced as one-tap chips on the log screen. */
export async function frequentSymptoms(db: SQLiteDatabase, limit = 4): Promise<string[]> {
  const rows = await db.getAllAsync<{ symptom: string }>(
    `SELECT symptom, COUNT(*) AS uses FROM symptom_logs WHERE profile_id = ?
     GROUP BY symptom ORDER BY uses DESC, MAX(taken_at) DESC LIMIT ?`,
    [CURRENT_PROFILE_ID, limit]
  );
  return rows.map((row) => row.symptom);
}

export function useSymptomLogs(range: RangeKey) {
  return useQuery(`symptoms:${range}`, (db) => listSymptomLogs(db, { from: rangeStart(range) }));
}

export function useRecentSymptomLogs(limit = 5) {
  return useQuery(`symptoms:recent:${limit}`, (db) => listSymptomLogs(db, { limit }));
}

export function useFrequentSymptoms(limit = 4) {
  return useQuery(`symptoms:frequent:${limit}`, (db) => frequentSymptoms(db, limit));
}
