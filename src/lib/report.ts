/**
 * Doctor-ready report generation.
 *
 * The HTML is written to be skimmed in seconds on paper: a summary table first,
 * then one block per metric with a chart and its readings, then symptoms,
 * medications and the questions the patient wants to ask. It renders to PDF
 * through expo-print and never loads a remote asset, so it works offline.
 */

import type { SQLiteDatabase } from 'expo-sqlite';

import { adherenceBetween, listMedications, type Adherence, type Medication } from '@/data/medications';
import { listPrepItems, type PrepItem } from '@/data/prep';
import { getProfile, type Profile } from '@/data/profile';
import { listReadings, readingLevel, readingValues, type Reading } from '@/data/readings';
import { listSymptomLogs, type SymptomLog } from '@/data/symptom-logs';
import { describeDays, formatLongDate, formatTime, formatTimeOfDay } from '@/lib/datetime';
import {
  contextLabel,
  displayUnit,
  formatReadingValue,
  formatValue,
  LEVEL_LABEL,
  METRIC_ORDER,
  METRICS,
  toDisplay,
  type MetricKey,
  type UnitPrefs,
} from '@/lib/metrics';
import { getSymptom, severityLabel } from '@/lib/symptoms';
import {
  chronological,
  fieldValues,
  levelDistribution,
  summarizeField,
  timeInRange,
  TREND_WORD,
} from '@/lib/stats';

export type ReportSections = {
  vitals: boolean;
  symptoms: boolean;
  medications: boolean;
  fullLog: boolean;
  questions: boolean;
};

export const DEFAULT_SECTIONS: ReportSections = {
  vitals: true,
  symptoms: true,
  medications: true,
  fullLog: true,
  questions: true,
};

export type ReportData = {
  profile: Profile;
  units: UnitPrefs;
  from: number;
  to: number;
  generatedAt: number;
  readingsByMetric: { metric: MetricKey; readings: Reading[] }[];
  symptoms: SymptomLog[];
  medications: Medication[];
  adherence: Adherence;
  questions: PrepItem[];
};

export async function collectReportData(
  db: SQLiteDatabase,
  from: number,
  to: number,
  units: UnitPrefs
): Promise<ReportData> {
  const [profile, readings, symptoms, medications, adherence, questions] = await Promise.all([
    getProfile(db),
    listReadings(db, { from, to }),
    listSymptomLogs(db, { from, to }),
    listMedications(db, { includeArchived: false }),
    adherenceBetween(db, from, to),
    listPrepItems(db),
  ]);

  const readingsByMetric = METRIC_ORDER.map((metric) => ({
    metric,
    readings: readings.filter((reading) => reading.metric === metric),
  })).filter((group) => group.readings.length > 0);

  return {
    profile,
    units,
    from,
    to,
    generatedAt: Date.now(),
    readingsByMetric,
    symptoms,
    medications,
    adherence,
    questions: questions.filter((item) => !item.done),
  };
}

function esc(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PRINT_COLORS: Record<string, string> = {
  low: '#20569F',
  normal: '#0F7050',
  borderline: '#8A5A08',
  high: '#B22A34',
  critical: '#7E1220',
};

/** A compact inline SVG line chart, sized for a printed page. */
function svgChart(values: number[], decimals: number): string {
  if (values.length < 2) return '';
  const width = 520;
  const height = 120;
  const pad = { top: 10, right: 8, bottom: 18, left: 38 };

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const points = values.map((value, index) => ({
    x: pad.left + (index / (values.length - 1)) * plotW,
    y: pad.top + (1 - (value - min) / span) * plotH,
  }));

  const path = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const dots = points
    .map((point) => `<circle cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="2.2" fill="#0E6E77" />`)
    .join('');

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <line x1="${pad.left}" y1="${pad.top}" x2="${width - pad.right}" y2="${pad.top}" stroke="#DDE3E8" stroke-dasharray="3 4" />
    <line x1="${pad.left}" y1="${pad.top + plotH / 2}" x2="${width - pad.right}" y2="${pad.top + plotH / 2}" stroke="#DDE3E8" stroke-dasharray="3 4" />
    <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="#C9D2D9" />
    <text x="${pad.left - 5}" y="${pad.top + 4}" font-size="9" fill="#6B757D" text-anchor="end">${max.toFixed(decimals)}</text>
    <text x="${pad.left - 5}" y="${pad.top + plotH + 3}" font-size="9" fill="#6B757D" text-anchor="end">${min.toFixed(decimals)}</text>
    <path d="${path}" fill="none" stroke="#0E6E77" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />
    ${dots}
  </svg>`;
}

function summaryRow(group: { metric: MetricKey; readings: Reading[] }, units: UnitPrefs): string {
  const def = METRICS[group.metric];
  const unit = displayUnit(group.metric, units);
  const inRange = timeInRange(group.readings);

  const cells = def.chartFields.map((field) => {
    const summary = summarizeField(group.readings, field);
    const fmt = (value: number | null) =>
      value === null ? '—' : formatValue(group.metric, value, units);
    return {
      label: def.chartFields.length > 1 ? def.fields.find((f) => f.key === field)?.shortLabel ?? '' : '',
      average: fmt(summary.average),
      low: fmt(summary.min),
      high: fmt(summary.max),
      trend: summary.trend ? TREND_WORD[summary.trend] : '—',
    };
  });

  const average = cells.map((cell) => (cell.label ? `${cell.label} ${cell.average}` : cell.average)).join(' / ');
  const range = cells
    .map((cell) => (cell.label ? `${cell.label} ${cell.low}–${cell.high}` : `${cell.low}–${cell.high}`))
    .join(' / ');

  return `<tr>
    <th scope="row">${esc(def.label)}<span class="unit"> (${esc(unit)})</span></th>
    <td>${group.readings.length}</td>
    <td>${esc(average)}</td>
    <td>${esc(range)}</td>
    <td>${inRange === null ? '—' : `${Math.round(inRange * 100)}%`}</td>
    <td>${esc(cells[0]?.trend ?? '—')}</td>
  </tr>`;
}

function metricSection(
  group: { metric: MetricKey; readings: Reading[] },
  units: UnitPrefs,
  includeLog: boolean
): string {
  const def = METRICS[group.metric];
  const unit = displayUnit(group.metric, units);
  const ordered = chronological(group.readings);
  const chartValues = fieldValues(group.readings, def.chartFields[0]).map((value) =>
    toDisplay(group.metric, value, units)
  );
  const decimals = group.metric === 'glucose' && units.glucose === 'mmol/L' ? 1 : group.metric === 'weight' || group.metric === 'temp' ? 1 : 0;
  const counts = levelDistribution(group.readings);

  const bandNote = Object.entries(counts)
    .filter(([key, value]) => key !== 'total' && value > 0)
    .map(([key, value]) => `${LEVEL_LABEL[key as keyof typeof LEVEL_LABEL]}: ${value}`)
    .join(' · ');

  const rows = includeLog
    ? ordered
        .slice()
        .reverse()
        .map((reading) => {
          const level = readingLevel(reading);
          const context = contextLabel(group.metric, reading.context);
          return `<tr>
            <td class="nowrap">${esc(new Date(reading.takenAt).toLocaleDateString())}</td>
            <td class="nowrap">${esc(formatTime(reading.takenAt))}</td>
            <td class="value">${esc(formatReadingValue(group.metric, readingValues(reading), units))}${
              reading.v3 !== null && group.metric === 'bp' ? `<span class="sub"> · pulse ${esc(Math.round(reading.v3))}</span>` : ''
            }</td>
            <td>${esc(context ?? '')}</td>
            <td>${
              level
                ? `<span class="pill" style="color:${PRINT_COLORS[level]};border-color:${PRINT_COLORS[level]}">${esc(LEVEL_LABEL[level])}</span>`
                : ''
            }</td>
            <td class="note">${esc(reading.note ?? '')}</td>
          </tr>`;
        })
        .join('')
    : '';

  return `<section class="metric">
    <h3>${esc(def.label)} <span class="unit">${esc(unit)}</span></h3>
    <p class="meta">${group.readings.length} reading${group.readings.length === 1 ? '' : 's'}${
      bandNote ? ` · ${esc(bandNote)}` : ''
    }</p>
    ${svgChart(chartValues, decimals)}
    ${
      includeLog
        ? `<table class="log">
      <thead><tr><th>Date</th><th>Time</th><th>Value</th><th>Context</th><th>Range</th><th>Note</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`
        : ''
    }
  </section>`;
}

export function buildReportHtml(data: ReportData, sections: ReportSections): string {
  const { units } = data;
  const period = `${formatLongDate(data.from)} — ${formatLongDate(data.to)}`;

  const summary = data.readingsByMetric.length
    ? `<table class="summary">
        <thead><tr><th scope="col">Measure</th><th scope="col">Readings</th><th scope="col">Average</th><th scope="col">Lowest–highest</th><th scope="col">In target</th><th scope="col">Trend</th></tr></thead>
        <tbody>${data.readingsByMetric.map((group) => summaryRow(group, units)).join('')}</tbody>
      </table>`
    : '<p class="empty">No vitals were logged in this period.</p>';

  const metrics =
    sections.vitals && data.readingsByMetric.length
      ? data.readingsByMetric.map((group) => metricSection(group, units, sections.fullLog)).join('')
      : '';

  const symptomRows = data.symptoms
    .map(
      (log) => `<tr>
        <td class="nowrap">${esc(new Date(log.takenAt).toLocaleDateString())}</td>
        <td class="nowrap">${esc(formatTime(log.takenAt))}</td>
        <td>${esc(getSymptom(log.symptom).label)}</td>
        <td>${esc(severityLabel(log.symptom, log.severity))} (${log.severity}/5)</td>
        <td class="note">${esc(log.note ?? '')}</td>
      </tr>`
    )
    .join('');

  const symptomBlock =
    sections.symptoms && data.symptoms.length
      ? `<section>
          <h2>Symptoms</h2>
          <table class="log">
            <thead><tr><th>Date</th><th>Time</th><th>Symptom</th><th>Severity</th><th>Note</th></tr></thead>
            <tbody>${symptomRows}</tbody>
          </table>
        </section>`
      : '';

  const medicationRows = data.medications
    .map(
      (medication) => `<tr>
        <td>${esc(medication.name)}</td>
        <td>${esc(medication.dose ?? '')}</td>
        <td>${esc(medication.times.map((time) => formatTimeOfDay(time)).join(', '))}</td>
        <td>${esc(describeDays(medication.days))}</td>
        <td class="note">${esc(medication.purpose ?? '')}</td>
      </tr>`
    )
    .join('');

  const adherence = data.adherence;
  const medicationBlock =
    sections.medications && data.medications.length
      ? `<section>
          <h2>Medications</h2>
          <table class="log">
            <thead><tr><th>Medication</th><th>Dose</th><th>Times</th><th>Days</th><th>Purpose</th></tr></thead>
            <tbody>${medicationRows}</tbody>
          </table>
          <p class="meta">Doses recorded this period: ${adherence.taken} taken · ${adherence.skipped} skipped · ${adherence.missed} not logged${
            adherence.rate !== null ? ` · ${Math.round(adherence.rate * 100)}% taken` : ''
          }</p>
        </section>`
      : '';

  const questionBlock =
    sections.questions && data.questions.length
      ? `<section>
          <h2>Questions for this visit</h2>
          <ul class="questions">${data.questions.map((item) => `<li>${esc(item.text)}</li>`).join('')}</ul>
        </section>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Health summary — ${esc(data.profile.name)}</title>
<style>
  @page { margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: #15202A;
    font-size: 10.5pt;
    line-height: 1.45;
    margin: 0;
  }
  header { border-bottom: 2px solid #0E6E77; padding-bottom: 10px; margin-bottom: 14px; }
  h1 { font-size: 19pt; margin: 0 0 2px; letter-spacing: -0.2px; }
  h2 { font-size: 12.5pt; margin: 20px 0 6px; padding-bottom: 3px; border-bottom: 1px solid #DDE3E8; }
  h3 { font-size: 11.5pt; margin: 14px 0 3px; }
  p { margin: 0 0 4px; }
  .who { font-size: 11pt; font-weight: 600; }
  .meta { color: #5B666F; font-size: 9pt; }
  .unit { color: #5B666F; font-weight: 400; font-size: 9pt; }
  .notice {
    border: 1px solid #C9D2D9; background: #F4F6F8; border-radius: 6px;
    padding: 8px 10px; font-size: 9pt; color: #3D4750; margin-bottom: 14px;
  }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 9.5pt; }
  th, td { text-align: left; padding: 4px 6px; border-bottom: 1px solid #E4E9ED; vertical-align: top; }
  thead th { background: #F0F3F5; font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.4px; color: #47525B; }
  tbody th { font-weight: 600; }
  .summary td, .summary th { white-space: nowrap; }
  .value { font-weight: 700; font-variant-numeric: tabular-nums; }
  .sub { font-weight: 400; color: #5B666F; }
  .nowrap { white-space: nowrap; }
  .note { color: #3D4750; }
  .pill { display: inline-block; border: 1px solid; border-radius: 9px; padding: 0 5px; font-size: 8.5pt; font-weight: 600; }
  /* Long reading tables must be allowed to flow across pages — keeping a whole
     section together strands half-empty pages. Keep headings with their content
     and never split a row instead. */
  .metric { break-inside: auto; }
  h2, h3 { break-after: avoid; page-break-after: avoid; }
  thead { display: table-header-group; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  .questions { margin: 4px 0 0 18px; padding: 0; }
  .questions li { margin-bottom: 3px; }
  .empty { color: #5B666F; font-style: italic; }
  footer { margin-top: 18px; padding-top: 8px; border-top: 1px solid #DDE3E8; color: #5B666F; font-size: 8.5pt; }
</style>
</head>
<body>
  <header>
    <h1>Health summary</h1>
    <p class="who">${esc(data.profile.name)}${data.profile.birthYear ? ` · born ${data.profile.birthYear}` : ''}</p>
    <p class="meta">${esc(period)} · generated ${esc(formatLongDate(data.generatedAt))} at ${esc(formatTime(data.generatedAt))}</p>
  </header>

  <div class="notice">
    Self-recorded by the patient using HealthLog. These are home measurements, not clinical
    observations, and the ranges shown are general population guidance — not a diagnosis.
  </div>

  <section>
    <h2>At a glance</h2>
    ${summary}
  </section>

  ${metrics}
  ${symptomBlock}
  ${medicationBlock}
  ${questionBlock}

  <footer>
    Generated by HealthLog. All data is entered and stored by the patient on their own device.
  </footer>
</body>
</html>`;
}

const CSV_HEADER = [
  'kind',
  'date',
  'time',
  'measure',
  'value_1',
  'value_2',
  'value_3',
  'unit',
  'context',
  'severity',
  'range',
  'note',
];

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** One flat CSV of vitals and symptoms, so the data opens cleanly in a spreadsheet. */
export function buildCsv(data: ReportData): string {
  const rows: string[] = [CSV_HEADER.join(',')];

  const readings = data.readingsByMetric.flatMap((group) => group.readings);
  for (const reading of chronological(readings)) {
    const def = METRICS[reading.metric];
    const level = readingLevel(reading);
    const values = def.fields.map((field) => {
      const raw = readingValues(reading)[field.key];
      return typeof raw === 'number' ? formatValue(reading.metric, raw, data.units) : '';
    });
    rows.push(
      [
        'vital',
        new Date(reading.takenAt).toLocaleDateString(),
        formatTime(reading.takenAt),
        def.label,
        values[0] ?? '',
        values[1] ?? '',
        values[2] ?? '',
        displayUnit(reading.metric, data.units),
        contextLabel(reading.metric, reading.context) ?? '',
        '',
        level ? LEVEL_LABEL[level] : '',
        reading.note ?? '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  for (const log of [...data.symptoms].sort((a, b) => a.takenAt - b.takenAt)) {
    rows.push(
      [
        'symptom',
        new Date(log.takenAt).toLocaleDateString(),
        formatTime(log.takenAt),
        getSymptom(log.symptom).label,
        '',
        '',
        '',
        '',
        '',
        `${log.severity}/5 ${severityLabel(log.symptom, log.severity)}`,
        '',
        log.note ?? '',
      ]
        .map(csvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}
