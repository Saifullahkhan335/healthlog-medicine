/**
 * Summary statistics for a set of readings: averages, extremes, how much of the
 * time a metric sat in range, and which direction it is drifting.
 *
 * Everything here is descriptive. Nothing infers a cause or suggests treatment —
 * the app's job is to make the pattern visible, not to explain it.
 */

import { readingLevel, readingValues, type Reading } from '@/data/readings';
import { addDays, dayKey, startOfDay } from '@/lib/datetime';
import {
  bandsFor,
  levelFromBands,
  type FieldKey,
  type MetricKey,
  type RangeLevel,
} from '@/lib/metrics';

export type Trend = 'rising' | 'falling' | 'steady';

export type Summary = {
  count: number;
  average: number | null;
  min: number | null;
  max: number | null;
  latest: number | null;
  trend: Trend | null;
};

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

/** Readings arrive newest-first from SQLite; charts and trends want oldest-first. */
export function chronological(readings: Reading[]): Reading[] {
  return [...readings].sort((a, b) => a.takenAt - b.takenAt);
}

export function fieldValues(readings: Reading[], field: FieldKey): number[] {
  const values: number[] = [];
  for (const reading of chronological(readings)) {
    const value = readingValues(reading)[field];
    if (typeof value === 'number' && Number.isFinite(value)) values.push(value);
  }
  return values;
}

/**
 * Compares the mean of the older half against the newer half. A 3% shift is the
 * threshold — smaller than that is noise for every metric we track.
 */
function trendOf(values: number[]): Trend | null {
  if (values.length < 4) return null;
  const middle = Math.floor(values.length / 2);
  const older = mean(values.slice(0, middle));
  const newer = mean(values.slice(middle));
  const overall = mean(values);
  if (older === null || newer === null || !overall) return 'steady';
  const change = (newer - older) / Math.abs(overall);
  if (change > 0.03) return 'rising';
  if (change < -0.03) return 'falling';
  return 'steady';
}

export function summarizeField(readings: Reading[], field: FieldKey): Summary {
  const values = fieldValues(readings, field);
  return {
    count: values.length,
    average: mean(values),
    min: values.length ? Math.min(...values) : null,
    max: values.length ? Math.max(...values) : null,
    latest: values.length ? values[values.length - 1] : null,
    trend: trendOf(values),
  };
}

/**
 * One value per day (the day's mean), oldest first. Several readings a day turn a
 * sparkline into a sawtooth that hides the actual direction of travel.
 */
export function dailyMeans(readings: Reading[], field: FieldKey): number[] {
  const byDay = new Map<string, number[]>();
  for (const reading of chronological(readings)) {
    const value = readingValues(reading)[field];
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const key = dayKey(reading.takenAt);
    const bucket = byDay.get(key);
    if (bucket) bucket.push(value);
    else byDay.set(key, [value]);
  }
  return [...byDay.values()].map(
    (values) => values.reduce((total, value) => total + value, 0) / values.length
  );
}

export type LevelCounts = Record<RangeLevel, number> & { total: number };

export function emptyLevelCounts(): LevelCounts {
  return { low: 0, normal: 0, borderline: 0, high: 0, critical: 0, total: 0 };
}

/** How the readings in a window distributed across the reference bands. */
export function levelDistribution(readings: Reading[]): LevelCounts {
  const counts = emptyLevelCounts();
  for (const reading of readings) {
    const level = readingLevel(reading);
    if (!level) continue;
    counts[level] += 1;
    counts.total += 1;
  }
  return counts;
}

/** Share of readings that landed in the normal band, or null when unknowable. */
export function timeInRange(readings: Reading[]): number | null {
  const counts = levelDistribution(readings);
  if (counts.total === 0) return null;
  return counts.normal / counts.total;
}

/** Readings worth a second look: outside the normal band on a primary field. */
export function flaggedReadings(readings: Reading[]): { reading: Reading; level: RangeLevel }[] {
  const flagged: { reading: Reading; level: RangeLevel }[] = [];
  for (const reading of readings) {
    const level = readingLevel(reading);
    if (level && level !== 'normal') flagged.push({ reading, level });
  }
  return flagged.sort((a, b) => b.reading.takenAt - a.reading.takenAt);
}

export function levelForValue(
  metric: MetricKey,
  field: FieldKey,
  value: number,
  context?: string | null
): RangeLevel | null {
  const bands = bandsFor(metric, field, context);
  return bands ? levelFromBands(bands, value) : null;
}

/** Consecutive days with at least one entry, counting back from today. */
export function currentStreak(timestamps: number[], now = Date.now()): number {
  if (timestamps.length === 0) return 0;
  const days = new Set(timestamps.map(dayKey));
  let streak = 0;
  let cursor = startOfDay(now);

  // A streak stays alive until the day is over, so today not being logged yet
  // does not wipe out yesterday's run.
  if (!days.has(dayKey(cursor))) {
    cursor = addDays(cursor, -1);
    if (!days.has(dayKey(cursor))) return 0;
  }

  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Distinct days with an entry inside a window. */
export function daysLogged(timestamps: number[]): number {
  return new Set(timestamps.map(dayKey)).size;
}

/** Sentence-case wording for a trend, for tables and reports. */
export const TREND_WORD: Record<Trend, string> = {
  rising: 'Rising',
  falling: 'Falling',
  steady: 'Steady',
};

export function trendLabel(trend: Trend | null, metric: MetricKey): string | null {
  if (!trend) return null;
  if (trend === 'steady') return 'Holding steady';
  const noun = metric === 'weight' ? 'Weight' : 'Readings';
  return trend === 'rising' ? `${noun} trending up` : `${noun} trending down`;
}
