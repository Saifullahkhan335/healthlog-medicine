import type { SQLiteDatabase } from 'expo-sqlite';

import { CURRENT_PROFILE_ID } from '@/data/profile';
import { notifyDataChanged, useQuery } from '@/data/store';

export type PrepItem = { id: number; text: string; done: boolean };

type PrepRow = { id: number; text: string; done: number };

export async function listPrepItems(db: SQLiteDatabase): Promise<PrepItem[]> {
  const rows = await db.getAllAsync<PrepRow>(
    'SELECT id, text, done FROM prep_items WHERE profile_id = ? ORDER BY done ASC, id ASC',
    [CURRENT_PROFILE_ID]
  );
  return rows.map((row) => ({ id: row.id, text: row.text, done: row.done === 1 }));
}

export async function addPrepItem(db: SQLiteDatabase, text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  await db.runAsync(
    'INSERT INTO prep_items (profile_id, text, done, created_at) VALUES (?, ?, 0, ?)',
    CURRENT_PROFILE_ID,
    trimmed,
    Date.now()
  );
  notifyDataChanged();
}

export async function togglePrepItem(db: SQLiteDatabase, id: number, done: boolean): Promise<void> {
  await db.runAsync('UPDATE prep_items SET done = ? WHERE id = ?', done ? 1 : 0, id);
  notifyDataChanged();
}

export async function deletePrepItem(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM prep_items WHERE id = ?', id);
  notifyDataChanged();
}

export function usePrepItems() {
  return useQuery('prep', listPrepItems);
}
