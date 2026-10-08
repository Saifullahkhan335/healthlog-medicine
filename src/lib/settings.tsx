/**
 * Device-level preferences (units, app lock, text size, onboarding state).
 *
 * Stored in `localStorage` rather than SQLite so they can be read
 * synchronously at launch — that avoids a flash of the wrong units or a
 * momentarily unlocked screen. Per-profile health data lives in SQLite.
 *
 * On native, expo-sqlite installs a `localStorage` backed by its key-value
 * store; on web it is the browser's own. Don't call expo-sqlite's synchronous
 * APIs on web: at launch they time out while its worker is still loading, and
 * the abandoned call then races SQLiteProvider's open inside the worker.
 */

import 'expo-sqlite/localStorage/install';
import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_UNITS, type UnitPrefs } from '@/lib/metrics';

const STORAGE_KEY = 'healthlog.settings.v1';

export type Settings = {
  onboarded: boolean;
  units: UnitPrefs;
  appLockEnabled: boolean;
  /** In-app bump on top of the OS text size, for users who need more. */
  largeText: boolean;
  notificationsRequested: boolean;
  lastExportAt: number | null;
};

const DEFAULTS: Settings = {
  onboarded: false,
  units: DEFAULT_UNITS,
  appLockEnabled: false,
  largeText: false,
  notificationsRequested: false,
  lastExportAt: null,
};

function readStoredSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      ...DEFAULTS,
      ...parsed,
      units: { ...DEFAULTS.units, ...(parsed.units ?? {}) },
    };
  } catch {
    return DEFAULTS;
  }
}

function writeStoredSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('[HealthLog] could not save settings', error);
  }
}

type SettingsContextValue = {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
};

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(readStoredSettings);

  const persist = useCallback((next: Settings) => {
    setSettings(next);
    writeStoredSettings(next);
  }, []);

  const update = useCallback(
    (patch: Partial<Settings>) => {
      setSettings((current) => {
        const next: Settings = {
          ...current,
          ...patch,
          units: { ...current.units, ...(patch.units ?? {}) },
        };
        writeStoredSettings(next);
        return next;
      });
    },
    []
  );

  const reset = useCallback(() => persist(DEFAULTS), [persist]);

  const value = useMemo(() => ({ settings, update, reset }), [settings, update, reset]);

  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings(): SettingsContextValue {
  const value = use(SettingsContext);
  if (!value) throw new Error('useSettings must be used inside <SettingsProvider>');
  return value;
}

export function useUnits(): UnitPrefs {
  return useSettings().settings.units;
}

/** Multiplier applied to every font size in `ThemedText`. */
export function useTextScale(): number {
  return useSettings().settings.largeText ? 1.2 : 1;
}
