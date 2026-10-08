import { readingLevel } from '@/data/readings';
import {
  chronological,
  currentStreak,
  dailyMeans,
  daysLogged,
  flaggedReadings,
  levelDistribution,
  summarizeField,
  timeInRange,
} from '@/lib/stats';
import { DAY, makeReading } from '@/lib/__tests__/fixtures';

const NOW = new Date('2026-06-15T10:00:00').getTime();

/** A fortnight of blood pressure drifting upwards, oldest last (as SQLite returns it). */
const rising = [
  makeReading('bp', { v1: 146, v2: 94 }, { takenAt: NOW - 2 * DAY }),
  makeReading('bp', { v1: 142, v2: 92 }, { takenAt: NOW - 3 * DAY }),
  makeReading('bp', { v1: 124, v2: 82 }, { takenAt: NOW - 4 * DAY }),
  makeReading('bp', { v1: 118, v2: 78 }, { takenAt: NOW - 5 * DAY }),
];

describe('summarising a field', () => {
  it('reports count, average and extremes', () => {
    const summary = summarizeField(rising, 'v1');
    expect(summary.count).toBe(4);
    expect(summary.average).toBe((118 + 124 + 142 + 146) / 4);
    expect(summary.min).toBe(118);
    expect(summary.max).toBe(146);
  });

  it('treats the newest reading as latest regardless of input order', () => {
    expect(summarizeField(rising, 'v1').latest).toBe(146);
  });

  it('skips readings missing that field', () => {
    const withGaps = [
      makeReading('bp', { v1: 120, v2: 80, v3: 70 }),
      makeReading('bp', { v1: 130, v2: 85 }),
    ];
    expect(summarizeField(withGaps, 'v3').count).toBe(1);
  });

  it('is empty-safe', () => {
    expect(summarizeField([], 'v1')).toEqual({
      count: 0,
      average: null,
      min: null,
      max: null,
      latest: null,
      trend: null,
    });
  });
});

describe('trend detection', () => {
  it('spots a rise and a fall', () => {
    expect(summarizeField(rising, 'v1').trend).toBe('rising');

    // Same values, timestamps reversed, so the series now declines over time.
    const falling = rising.map((reading, index) => ({
      ...reading,
      takenAt: NOW - (rising.length - 1 - index) * DAY,
    }));
    expect(summarizeField(falling, 'v1').trend).toBe('falling');
  });

  it('calls small wobbles steady', () => {
    const flat = [0, 1, 2, 3, 4].map((index) =>
      makeReading('weight', { v1: 70 + (index % 2) * 0.2 }, { takenAt: NOW - index * DAY })
    );
    expect(summarizeField(flat, 'v1').trend).toBe('steady');
  });

  it('refuses to call a trend on too few readings', () => {
    expect(summarizeField(rising.slice(0, 3), 'v1').trend).toBeNull();
  });
});

describe('ordering', () => {
  it('puts readings oldest first for charting', () => {
    const ordered = chronological(rising);
    expect(ordered[0].takenAt).toBeLessThan(ordered[ordered.length - 1].takenAt);
  });
});

describe('range distribution', () => {
  it('counts readings per band', () => {
    const counts = levelDistribution(rising);
    expect(counts.total).toBe(4);
    expect(counts.normal).toBe(1);
    expect(counts.borderline).toBe(1);
    expect(counts.high).toBe(2);
  });

  it('reports time in range as a fraction', () => {
    expect(timeInRange(rising)).toBe(0.25);
  });

  it('returns null when nothing can be graded', () => {
    expect(timeInRange([makeReading('weight', { v1: 70 })])).toBeNull();
    expect(timeInRange([])).toBeNull();
  });

  it('agrees with the per-reading level', () => {
    expect(readingLevel(makeReading('bp', { v1: 145, v2: 95 }))).toBe('high');
  });
});

describe('flagged readings', () => {
  it('excludes in-range readings and lists the newest first', () => {
    const flagged = flaggedReadings(rising);
    expect(flagged).toHaveLength(3);
    expect(flagged[0].reading.takenAt).toBeGreaterThan(flagged[1].reading.takenAt);
    expect(flagged.every((entry) => entry.level !== 'normal')).toBe(true);
  });

  it('never flags a metric with no reference range', () => {
    expect(flaggedReadings([makeReading('weight', { v1: 140 })])).toHaveLength(0);
  });
});

describe('streaks', () => {
  it('counts consecutive days back from today', () => {
    expect(currentStreak([NOW, NOW - DAY, NOW - 2 * DAY], NOW)).toBe(3);
  });

  it('stays alive while today is still unlogged', () => {
    expect(currentStreak([NOW - DAY, NOW - 2 * DAY], NOW)).toBe(2);
  });

  it('breaks once two days are missed', () => {
    expect(currentStreak([NOW - 2 * DAY, NOW - 3 * DAY], NOW)).toBe(0);
  });

  it('ignores a gap further back', () => {
    expect(currentStreak([NOW, NOW - DAY, NOW - 5 * DAY], NOW)).toBe(2);
  });

  it('is zero with nothing logged', () => {
    expect(currentStreak([], NOW)).toBe(0);
  });

  it('counts several entries on one day once', () => {
    expect(daysLogged([NOW, NOW + 1000, NOW - DAY])).toBe(2);
    expect(currentStreak([NOW, NOW + 1000], NOW)).toBe(1);
  });
});

describe('daily means', () => {
  it('collapses several readings a day into one point', () => {
    const readings = [
      makeReading('glucose', { v1: 100 }, { takenAt: NOW - DAY }),
      makeReading('glucose', { v1: 200 }, { takenAt: NOW - DAY + 3600_000 }),
      makeReading('glucose', { v1: 90 }, { takenAt: NOW }),
    ];
    expect(dailyMeans(readings, 'v1')).toEqual([150, 90]);
  });

  it('returns points oldest first', () => {
    const readings = [
      makeReading('weight', { v1: 80 }, { takenAt: NOW }),
      makeReading('weight', { v1: 82 }, { takenAt: NOW - 2 * DAY }),
    ];
    expect(dailyMeans(readings, 'v1')).toEqual([82, 80]);
  });

  it('skips readings with no value for that field', () => {
    const readings = [
      makeReading('bp', { v1: 120, v2: 80, v3: 70 }, { takenAt: NOW - DAY }),
      makeReading('bp', { v1: 130, v2: 85 }, { takenAt: NOW }),
    ];
    expect(dailyMeans(readings, 'v3')).toEqual([70]);
  });

  it('is empty-safe', () => {
    expect(dailyMeans([], 'v1')).toEqual([]);
  });
});
