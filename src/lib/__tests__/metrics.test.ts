import {
  classifyReading,
  describeNormalRange,
  displayUnit,
  formatReadingValue,
  formatValue,
  fromDisplay,
  toDisplay,
} from '@/lib/metrics';
import { ALT_UNITS, METRIC_UNITS } from '@/lib/__tests__/fixtures';

describe('blood pressure classification', () => {
  it('follows the ACC/AHA categories', () => {
    expect(classifyReading('bp', { v1: 118, v2: 78 })).toBe('normal');
    // 120/80 is already "elevated" / stage 1 — normal requires under both numbers.
    expect(classifyReading('bp', { v1: 120, v2: 80 })).toBe('borderline');
    expect(classifyReading('bp', { v1: 135, v2: 85 })).toBe('borderline');
    expect(classifyReading('bp', { v1: 145, v2: 95 })).toBe('high');
    expect(classifyReading('bp', { v1: 185, v2: 125 })).toBe('critical');
    expect(classifyReading('bp', { v1: 85, v2: 55 })).toBe('low');
  });

  it('takes the worse of the two numbers', () => {
    expect(classifyReading('bp', { v1: 118, v2: 95 })).toBe('high');
    expect(classifyReading('bp', { v1: 190, v2: 70 })).toBe('critical');
  });

  it('ignores pulse, which is recorded but not graded with the pressure', () => {
    expect(classifyReading('bp', { v1: 115, v2: 75, v3: 160 })).toBe('normal');
  });

  it('grades a partial reading on what is there', () => {
    expect(classifyReading('bp', { v1: 150, v2: null })).toBe('high');
    expect(classifyReading('bp', { v1: null, v2: null })).toBeNull();
  });
});

describe('blood sugar classification', () => {
  it('depends on when the reading was taken', () => {
    expect(classifyReading('glucose', { v1: 110 }, 'fasting')).toBe('borderline');
    expect(classifyReading('glucose', { v1: 110 }, 'post_meal')).toBe('normal');
    expect(classifyReading('glucose', { v1: 110 }, 'pre_meal')).toBe('normal');
  });

  it('flags hypoglycaemia regardless of context', () => {
    for (const context of ['fasting', 'pre_meal', 'post_meal', 'bedtime', 'random']) {
      expect(classifyReading('glucose', { v1: 60 }, context)).toBe('low');
    }
  });

  it('separates the diabetes range from a very high reading', () => {
    expect(classifyReading('glucose', { v1: 140 }, 'fasting')).toBe('high');
    expect(classifyReading('glucose', { v1: 260 }, 'fasting')).toBe('critical');
    expect(classifyReading('glucose', { v1: 210 }, 'post_meal')).toBe('high');
  });

  it('falls back to anytime targets when no context is given', () => {
    expect(classifyReading('glucose', { v1: 110 }, null)).toBe('normal');
  });
});

describe('the remaining metrics', () => {
  it('grades oxygen saturation downwards', () => {
    expect(classifyReading('spo2', { v1: 97 })).toBe('normal');
    expect(classifyReading('spo2', { v1: 92 })).toBe('borderline');
    expect(classifyReading('spo2', { v1: 89 })).toBe('low');
    expect(classifyReading('spo2', { v1: 85 })).toBe('critical');
  });

  it('grades temperature in both directions', () => {
    expect(classifyReading('temp', { v1: 36.6 })).toBe('normal');
    expect(classifyReading('temp', { v1: 37.6 })).toBe('borderline');
    expect(classifyReading('temp', { v1: 38.5 })).toBe('high');
    expect(classifyReading('temp', { v1: 34.5 })).toBe('low');
  });

  it('grades heart rate in both directions', () => {
    expect(classifyReading('hr', { v1: 72 })).toBe('normal');
    expect(classifyReading('hr', { v1: 55 })).toBe('borderline');
    expect(classifyReading('hr', { v1: 45 })).toBe('low');
    expect(classifyReading('hr', { v1: 120 })).toBe('high');
  });

  it('leaves weight ungraded, since a healthy weight is personal', () => {
    expect(classifyReading('weight', { v1: 70 })).toBeNull();
    expect(classifyReading('weight', { v1: 140 })).toBeNull();
  });
});

describe('units', () => {
  it('converts for display without touching stored values', () => {
    expect(formatValue('glucose', 100, ALT_UNITS)).toBe('5.6');
    expect(formatValue('glucose', 100, METRIC_UNITS)).toBe('100');
    expect(formatValue('weight', 70, ALT_UNITS)).toBe('154.3');
    expect(formatValue('temp', 37, ALT_UNITS)).toBe('98.6');
  });

  it('round-trips every convertible metric', () => {
    for (const [metric, value] of [
      ['glucose', 137],
      ['weight', 81.4],
      ['temp', 38.3],
    ] as const) {
      const shown = toDisplay(metric, value, ALT_UNITS);
      expect(fromDisplay(metric, shown, ALT_UNITS)).toBeCloseTo(value, 9);
    }
  });

  it('leaves unit-invariant metrics alone', () => {
    for (const metric of ['bp', 'hr', 'spo2'] as const) {
      expect(toDisplay(metric, 120, ALT_UNITS)).toBe(120);
      expect(displayUnit(metric, ALT_UNITS)).toBe(displayUnit(metric, METRIC_UNITS));
    }
  });

  it('labels the unit the user chose', () => {
    expect(displayUnit('glucose', ALT_UNITS)).toBe('mmol/L');
    expect(displayUnit('temp', ALT_UNITS)).toBe('°F');
    expect(displayUnit('weight', METRIC_UNITS)).toBe('kg');
  });
});

describe('formatting a reading', () => {
  it('writes blood pressure as a pair', () => {
    expect(formatReadingValue('bp', { v1: 120, v2: 80 }, METRIC_UNITS)).toBe('120/80');
  });

  it('falls back gracefully when a value is missing', () => {
    expect(formatReadingValue('glucose', { v1: null }, METRIC_UNITS)).toBe('—');
    expect(formatReadingValue('bp', { v1: 130, v2: null }, METRIC_UNITS)).toBe('130');
  });

  it('respects the chosen units', () => {
    expect(formatReadingValue('glucose', { v1: 100 }, ALT_UNITS)).toBe('5.6');
  });
});

describe('describing the in-range window', () => {
  it('reads out the normal band in the user’s units', () => {
    expect(describeNormalRange('bp', 'v1', null, METRIC_UNITS)).toBe('90–119');
    expect(describeNormalRange('bp', 'v2', null, METRIC_UNITS)).toBe('60–79');
    expect(describeNormalRange('hr', 'v1', null, METRIC_UNITS)).toBe('60–100');
    expect(describeNormalRange('temp', 'v1', null, METRIC_UNITS)).toBe('36.1–37.2');
  });

  it('changes with the blood sugar context', () => {
    expect(describeNormalRange('glucose', 'v1', 'fasting', METRIC_UNITS)).toBe('70–99');
    expect(describeNormalRange('glucose', 'v1', 'post_meal', METRIC_UNITS)).toBe('70–139');
  });

  it('handles an open-ended band', () => {
    expect(describeNormalRange('spo2', 'v1', null, METRIC_UNITS)).toBe('95 and above');
  });

  it('has nothing to say about weight', () => {
    expect(describeNormalRange('weight', 'v1', null, METRIC_UNITS)).toBeNull();
  });
});
