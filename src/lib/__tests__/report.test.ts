import { buildCsv, buildReportHtml, DEFAULT_SECTIONS, type ReportData } from '@/lib/report';
import {
  ALT_UNITS,
  DAY,
  makeMedication,
  makeReading,
  METRIC_UNITS,
} from '@/lib/__tests__/fixtures';

const NOW = new Date('2026-06-15T10:00:00').getTime();

function makeReportData(overrides: Partial<ReportData> = {}): ReportData {
  return {
    profile: {
      id: 1,
      name: 'Ada <Lovelace>',
      birthYear: 1965,
      conditions: ['hypertension'],
      tracked: ['bp'],
    },
    units: METRIC_UNITS,
    from: NOW - 29 * DAY,
    to: NOW,
    generatedAt: NOW,
    readingsByMetric: [
      {
        metric: 'bp',
        readings: [
          makeReading(
            'bp',
            { v1: 118, v2: 78, v3: 66 },
            { takenAt: NOW - 3 * DAY, note: 'after "salty" dinner, tired' }
          ),
          makeReading('bp', { v1: 146, v2: 94 }, { takenAt: NOW - DAY }),
        ],
      },
    ],
    symptoms: [
      { id: 1, symptom: 'headache', severity: 4, note: 'behind the eyes', takenAt: NOW - DAY },
    ],
    medications: [makeMedication({ times: ['08:00', '20:00'], days: [1, 2, 3, 4, 5] })],
    adherence: { taken: 40, skipped: 2, missed: 3, scheduled: 45, rate: 40 / 45 },
    questions: [{ id: 1, text: 'Is 140/90 my target?', done: false }],
    ...overrides,
  };
}

describe('the printed report', () => {
  it('includes every section a clinician skims', () => {
    const html = buildReportHtml(makeReportData(), DEFAULT_SECTIONS);
    for (const needle of [
      'Health summary',
      'At a glance',
      'Blood pressure',
      '<h2>Symptoms</h2>',
      '<h2>Medications</h2>',
      'Questions for this visit',
      '<svg',
      '118/78',
      'Amlodipine',
      'Is 140/90 my target?',
      'Weekdays',
    ]) {
      expect(html).toContain(needle);
    }
  });

  it('states the in-target share and adherence rate', () => {
    const html = buildReportHtml(makeReportData(), DEFAULT_SECTIONS);
    expect(html).toContain('50%'); // one of two readings in range
    expect(html).toContain('89%'); // 40 of 45 settled doses taken
  });

  it('says plainly that these are self-recorded home measurements', () => {
    const html = buildReportHtml(makeReportData(), DEFAULT_SECTIONS);
    expect(html).toContain('not a diagnosis');
    expect(html).toMatch(/home measurements/i);
  });

  it('escapes anything the user typed', () => {
    const html = buildReportHtml(makeReportData(), DEFAULT_SECTIONS);
    expect(html).toContain('Ada &lt;Lovelace&gt;');
    expect(html).not.toContain('Ada <Lovelace>');
    expect(html).toContain('after &quot;salty&quot; dinner, tired');
  });

  it('honours the section switches', () => {
    const html = buildReportHtml(makeReportData(), {
      vitals: true,
      symptoms: false,
      medications: false,
      fullLog: false,
      questions: false,
    });
    expect(html).toContain('At a glance');
    expect(html).not.toContain('<h2>Symptoms</h2>');
    expect(html).not.toContain('<h2>Medications</h2>');
    expect(html).not.toContain('Questions for this visit');
    // The per-reading table is what `fullLog` controls.
    expect(html).not.toContain('<table class="log">');
  });

  it('says so when the period is empty rather than printing a blank page', () => {
    const html = buildReportHtml(
      makeReportData({ readingsByMetric: [], symptoms: [], medications: [], questions: [] }),
      DEFAULT_SECTIONS
    );
    expect(html).toContain('No vitals were logged in this period.');
  });
});

describe('the CSV export', () => {
  it('has a stable header and one row per entry', () => {
    const lines = buildCsv(makeReportData()).split('\n');
    expect(lines[0]).toBe(
      'kind,date,time,measure,value_1,value_2,value_3,unit,context,severity,range,note'
    );
    expect(lines).toHaveLength(1 + 2 + 1);
    expect(lines[1].startsWith('vital,')).toBe(true);
    expect(lines[lines.length - 1].startsWith('symptom,')).toBe(true);
  });

  it('carries every field of a reading', () => {
    const csv = buildCsv(makeReportData());
    expect(csv).toContain(',118,78,66,');
    expect(csv).toContain(',mmHg,');
    expect(csv).toContain('In range');
  });

  it('quotes fields containing commas and doubles embedded quotes', () => {
    expect(buildCsv(makeReportData())).toContain('"after ""salty"" dinner, tired"');
  });

  it('writes values in the units the user chose', () => {
    const csv = buildCsv(
      makeReportData({
        units: ALT_UNITS,
        readingsByMetric: [
          {
            metric: 'glucose',
            readings: [makeReading('glucose', { v1: 100 }, { context: 'fasting', takenAt: NOW })],
          },
        ],
      })
    );
    expect(csv).toContain(',5.6,');
    expect(csv).toContain(',mmol/L,');
    expect(csv).toContain('Fasting');
  });

  it('records symptom severity in words as well as numbers', () => {
    expect(buildCsv(makeReportData())).toContain('4/5 Severe');
  });
});
