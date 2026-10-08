import type { SQLiteDatabase } from 'expo-sqlite';

import { notifyDataChanged, useQuery } from '@/data/store';
import { parseJsonArray } from '@/lib/db';
import { isMetricKey, type MetricKey } from '@/lib/metrics';

/**
 * Multi-profile support is a later trail; every row already carries a
 * `profile_id` so adding it means adding a switcher, not a migration.
 */
export const CURRENT_PROFILE_ID = 1;

export type Profile = {
  id: number;
  name: string;
  birthYear: number | null;
  conditions: string[];
  /** Metrics shown on the dashboard, in the user's chosen order. */
  tracked: MetricKey[];
};

type ProfileRow = {
  id: number;
  name: string;
  birth_year: number | null;
  conditions: string;
  tracked: string;
};

export async function getProfile(db: SQLiteDatabase): Promise<Profile> {
  const row = await db.getFirstAsync<ProfileRow>('SELECT * FROM profiles WHERE id = ?', [
    CURRENT_PROFILE_ID,
  ]);
  return {
    id: row?.id ?? CURRENT_PROFILE_ID,
    name: row?.name ?? 'Me',
    birthYear: row?.birth_year ?? null,
    conditions: parseJsonArray<string>(row?.conditions, []),
    tracked: parseJsonArray<string>(row?.tracked, []).filter(isMetricKey),
  };
}

export async function saveProfile(
  db: SQLiteDatabase,
  patch: Partial<Omit<Profile, 'id'>>
): Promise<void> {
  const current = await getProfile(db);
  const next = { ...current, ...patch };
  await db.runAsync(
    `UPDATE profiles SET name = ?, birth_year = ?, conditions = ?, tracked = ? WHERE id = ?`,
    next.name,
    next.birthYear,
    JSON.stringify(next.conditions),
    JSON.stringify(next.tracked),
    CURRENT_PROFILE_ID
  );
  notifyDataChanged();
}

export function useProfile() {
  return useQuery('profile', getProfile);
}
