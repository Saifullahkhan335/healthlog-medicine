/**
 * Local backup and restore.
 *
 * A snapshot is written to the app's documents directory — which is included in
 * the device's own encrypted backup (iCloud / Google) — and can also be saved
 * anywhere the user likes through the share sheet. Nothing is uploaded by the app,
 * so the user keeps full ownership of the file.
 */

import { File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyDataChanged } from '@/data/store';
import { wipeAllData } from '@/lib/db';

const BACKUP_FILENAME = 'healthlog-backup.json';
const BACKUP_VERSION = 1;

type Row = Record<string, string | number | null>;

export type BackupPayload = {
  app: 'healthlog';
  version: number;
  exportedAt: number;
  tables: Record<string, Row[]>;
};

const TABLES = [
  'profiles',
  'readings',
  'symptom_logs',
  'medications',
  'med_events',
  'reminders',
  'goals',
  'prep_items',
] as const;

export async function createBackupPayload(db: SQLiteDatabase): Promise<BackupPayload> {
  const tables: Record<string, Row[]> = {};
  for (const table of TABLES) {
    tables[table] = await db.getAllAsync<Row>(`SELECT * FROM ${table}`);
  }
  return { app: 'healthlog', version: BACKUP_VERSION, exportedAt: Date.now(), tables };
}

export async function createBackupJson(db: SQLiteDatabase): Promise<string> {
  return JSON.stringify(await createBackupPayload(db), null, 2);
}

/** Writes the snapshot into the documents directory, replacing the previous one. */
export async function writeLocalBackup(db: SQLiteDatabase): Promise<{ uri: string; size: number }> {
  const json = await createBackupJson(db);
  const file = new File(Paths.document, BACKUP_FILENAME);
  if (file.exists) file.delete();
  file.create({ overwrite: true, intermediates: true });
  file.write(json);
  return { uri: file.uri, size: file.size };
}

export function localBackupInfo(): { exists: boolean; modifiedAt: number | null; size: number } {
  const file = new File(Paths.document, BACKUP_FILENAME);
  if (!file.exists) return { exists: false, modifiedAt: null, size: 0 };
  return { exists: true, modifiedAt: file.modificationTime ?? null, size: file.size };
}

export function parseBackup(json: string): BackupPayload {
  const parsed = JSON.parse(json) as Partial<BackupPayload>;
  if (parsed?.app !== 'healthlog' || typeof parsed.tables !== 'object' || !parsed.tables) {
    throw new Error('That file is not a HealthLog backup.');
  }
  if ((parsed.version ?? 0) > BACKUP_VERSION) {
    throw new Error('That backup was made by a newer version of HealthLog.');
  }
  return {
    app: 'healthlog',
    version: parsed.version ?? BACKUP_VERSION,
    exportedAt: parsed.exportedAt ?? Date.now(),
    tables: parsed.tables as Record<string, Row[]>,
  };
}

/** Replaces all stored data with the backup's contents. */
export async function restoreBackup(db: SQLiteDatabase, payload: BackupPayload): Promise<void> {
  await wipeAllData(db);

  await db.withExclusiveTransactionAsync(async (txn) => {
    for (const table of TABLES) {
      const rows = payload.tables[table] ?? [];
      for (const row of rows) {
        const columns = Object.keys(row);
        if (columns.length === 0) continue;
        const placeholders = columns.map(() => '?').join(', ');
        const values = columns.map((column) => row[column]);
        await txn.runAsync(
          `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
          values
        );
      }
    }
  });

  notifyDataChanged();
}

export async function pickBackupFile(): Promise<string | null> {
  const result = await File.pickFileAsync({ mimeTypes: ['application/json'] });
  if (result.canceled || !result.result) return null;
  return result.result.text();
}

export function backupFilename(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `healthlog-backup-${stamp}.json`;
}
