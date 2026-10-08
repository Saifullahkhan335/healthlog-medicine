import type { Reading } from '@/data/readings';
import type { DoseSlot, Medication } from '@/data/medications';
import type { Reminder } from '@/data/reminders';
import type { MetricKey, UnitPrefs } from '@/lib/metrics';

export const DAY = 86_400_000;

export const METRIC_UNITS: UnitPrefs = { glucose: 'mg/dL', weight: 'kg', temp: 'C' };
/** The other unit for every metric, so conversions get exercised together. */
export const ALT_UNITS: UnitPrefs = { glucose: 'mmol/L', weight: 'lb', temp: 'F' };

let nextId = 1;

export function makeReading(
  metric: MetricKey,
  values: { v1: number; v2?: number | null; v3?: number | null },
  extra: { context?: string | null; note?: string | null; takenAt?: number } = {}
): Reading {
  const takenAt = extra.takenAt ?? Date.now();
  return {
    id: nextId++,
    metric,
    v1: values.v1,
    v2: values.v2 ?? null,
    v3: values.v3 ?? null,
    context: extra.context ?? null,
    note: extra.note ?? null,
    takenAt,
    createdAt: takenAt,
  };
}

export function makeMedication(overrides: Partial<Medication> = {}): Medication {
  return {
    id: 1,
    name: 'Amlodipine',
    dose: '5 mg',
    purpose: 'blood pressure',
    times: ['08:00'],
    days: [0, 1, 2, 3, 4, 5, 6],
    remindersEnabled: true,
    notificationIds: [],
    archived: false,
    createdAt: 0,
    ...overrides,
  };
}

export function makeDoseSlot(
  dueAt: number,
  status: DoseSlot['status'] = 'pending',
  medication: Partial<Medication> = {}
): DoseSlot {
  return { medication: makeMedication(medication), slot: '08:00', dueAt, status };
}

export function makeReminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: 1,
    kind: 'metric',
    target: 'bp',
    label: 'Log your blood pressure',
    time: '08:00',
    days: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
    notificationIds: [],
    ...overrides,
  };
}
