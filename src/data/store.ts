/**
 * A deliberately small data layer: SQLite reads run through `useQuery`, and any
 * write calls `notifyDataChanged()` so every mounted query refetches. For an
 * on-device app with tables this size that is both simpler and faster than a
 * cache with invalidation rules.
 */

import { useSQLiteContext } from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

let revision = 0;
const listeners = new Set<() => void>();

export function notifyDataChanged(): void {
  revision += 1;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getRevision(): number {
  return revision;
}

export function useDataRevision(): number {
  return useSyncExternalStore(subscribe, getRevision, getRevision);
}

export type QueryState<T> = {
  data: T | undefined;
  loading: boolean;
  error: Error | null;
};

type Settled<T> = { token: string; data: T | undefined; error: Error | null };

/**
 * Runs `load` against the database and re-runs it whenever `key` changes or any
 * write happens. `key` is a plain string so callers stay explicit about what a
 * query depends on (e.g. `readings:bp:30d`).
 *
 * Results from a previous key stay on screen until the new ones land, which
 * avoids a flash of empty state every time a filter changes.
 */
export function useQuery<T>(key: string, load: (db: SQLiteDatabase) => Promise<T>): QueryState<T> {
  const db = useSQLiteContext();
  const dataRevision = useDataRevision();
  const token = `${dataRevision}:${key}`;

  const [settled, setSettled] = useState<Settled<T>>({ token: '', data: undefined, error: null });

  // The loader closes over props, so it changes identity every render. Keeping it
  // in a ref — synced in an effect rather than during render — lets the fetch
  // effect depend only on what the query actually reads.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let cancelled = false;

    loadRef
      .current(db)
      .then((data) => {
        if (!cancelled) setSettled({ token, data, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const wrapped = error instanceof Error ? error : new Error(String(error));
        console.warn(`[HealthLog] query "${key}" failed`, wrapped);
        setSettled((current) => ({ token, data: current.data, error: wrapped }));
      });

    return () => {
      cancelled = true;
    };
  }, [db, token, key]);

  return { data: settled.data, loading: settled.token !== token, error: settled.error };
}
