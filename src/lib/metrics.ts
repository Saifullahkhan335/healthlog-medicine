/**
 * The metric registry: every vital HealthLog can track, its input fields, the
 * reference ranges used for colour-coding, and unit conversion.
 *
 * Readings are always stored in canonical units (mmHg, mg/dL, kg, °C, bpm, %)
 * and converted at the edges for display, so switching units never rewrites data.
 *
 * Reference ranges follow widely published guidance (ACC/AHA 2017 for blood
 * pressure, ADA targets for glucose). They exist to help someone spot a trend
 * worth mentioning to their doctor — they are not a diagnosis.
 */

import type { IconName } from '@/lib/icons';

export type MetricKey = 'bp' | 'glucose' | 'weight' | 'hr' | 'temp' | 'spo2';

export type RangeLevel = 'low' | 'normal' | 'borderline' | 'high' | 'critical';

export type FieldKey = 'v1' | 'v2' | 'v3';

/** A band matches when `value <= upTo`; `upTo: null` is the open-ended top band. */
export type Band = { upTo: number | null; level: RangeLevel };

export type UnitPrefs = {
  glucose: 'mg/dL' | 'mmol/L';
  weight: 'kg' | 'lb';
  temp: 'C' | 'F';
};

export const DEFAULT_UNITS: UnitPrefs = { glucose: 'mg/dL', weight: 'kg', temp: 'C' };

const LEVEL_RANK: Record<RangeLevel, number> = {
  normal: 0,
  borderline: 1,
  low: 2,
  high: 3,
  critical: 4,
};

export const LEVEL_LABEL: Record<RangeLevel, string> = {
  low: 'Low',
  normal: 'In range',
  borderline: 'Borderline',
  high: 'High',
  critical: 'Very high',
};

/** Maps a level onto a theme colour key. */
export const LEVEL_COLOR: Record<RangeLevel, 'low' | 'normal' | 'borderline' | 'high' | 'critical'> =
  {
    low: 'low',
    normal: 'normal',
    borderline: 'borderline',
    high: 'high',
    critical: 'critical',
  };

export function levelFromBands(bands: Band[], value: number): RangeLevel {
  for (const band of bands) {
    if (band.upTo === null || value <= band.upTo) return band.level;
  }
  return bands[bands.length - 1].level;
}

export function worstLevel(levels: (RangeLevel | null)[]): RangeLevel | null {
  let worst: RangeLevel | null = null;
  for (const level of levels) {
    if (!level) continue;
    if (!worst || LEVEL_RANK[level] > LEVEL_RANK[worst]) worst = level;
  }
  return worst;
}

// ---------------------------------------------------------------------------
// Reference ranges (canonical units)
// ---------------------------------------------------------------------------

const SYSTOLIC_BANDS: Band[] = [
  { upTo: 89, level: 'low' },
  { upTo: 119, level: 'normal' },
  { upTo: 139, level: 'borderline' },
  { upTo: 179, level: 'high' },
  { upTo: null, level: 'critical' },
];

const DIASTOLIC_BANDS: Band[] = [
  { upTo: 59, level: 'low' },
  { upTo: 79, level: 'normal' },
  { upTo: 89, level: 'borderline' },
  { upTo: 119, level: 'high' },
  { upTo: null, level: 'critical' },
];

const PULSE_BANDS: Band[] = [
  { upTo: 49, level: 'low' },
  { upTo: 59, level: 'borderline' },
  { upTo: 100, level: 'normal' },
  { upTo: 110, level: 'borderline' },
  { upTo: 130, level: 'high' },
  { upTo: null, level: 'critical' },
];

const TEMP_BANDS: Band[] = [
  { upTo: 34.9, level: 'low' },
  { upTo: 36.0, level: 'borderline' },
  { upTo: 37.2, level: 'normal' },
  { upTo: 38.0, level: 'borderline' },
  { upTo: 39.4, level: 'high' },
  { upTo: null, level: 'critical' },
];

const SPO2_BANDS: Band[] = [
  { upTo: 87, level: 'critical' },
  { upTo: 90, level: 'low' },
  { upTo: 94, level: 'borderline' },
  { upTo: null, level: 'normal' },
];

/** Glucose targets depend entirely on when the reading was taken. */
const GLUCOSE_BANDS: Record<string, Band[]> = {
  fasting: [
    { upTo: 69, level: 'low' },
    { upTo: 99, level: 'normal' },
    { upTo: 125, level: 'borderline' },
    { upTo: 249, level: 'high' },
    { upTo: null, level: 'critical' },
  ],
  pre_meal: [
    { upTo: 69, level: 'low' },
    { upTo: 130, level: 'normal' },
    { upTo: 180, level: 'borderline' },
    { upTo: 249, level: 'high' },
    { upTo: null, level: 'critical' },
  ],
  post_meal: [
    { upTo: 69, level: 'low' },
    { upTo: 139, level: 'normal' },
    { upTo: 199, level: 'borderline' },
    { upTo: 299, level: 'high' },
    { upTo: null, level: 'critical' },
  ],
  bedtime: [
    { upTo: 69, level: 'low' },
    { upTo: 89, level: 'borderline' },
    { upTo: 150, level: 'normal' },
    { upTo: 200, level: 'borderline' },
    { upTo: 299, level: 'high' },
    { upTo: null, level: 'critical' },
  ],
  random: [
    { upTo: 69, level: 'low' },
    { upTo: 139, level: 'normal' },
    { upTo: 199, level: 'borderline' },
    { upTo: 299, level: 'high' },
    { upTo: null, level: 'critical' },
  ],
};

export const GLUCOSE_CONTEXTS = [
  { key: 'fasting', label: 'Fasting' },
  { key: 'pre_meal', label: 'Before meal' },
  { key: 'post_meal', label: 'After meal' },
  { key: 'bedtime', label: 'Bedtime' },
  { key: 'random', label: 'Anytime' },
] as const;

export const BP_CONTEXTS = [
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
  { key: 'after_rest', label: 'After rest' },
  { key: 'after_exercise', label: 'After exercise' },
] as const;

// ---------------------------------------------------------------------------
// Metric definitions
// ---------------------------------------------------------------------------

export type MetricField = {
  key: FieldKey;
  label: string;
  shortLabel: string;
  optional?: boolean;
  /** Canonical-unit bounds; used to reject typos like a systolic of 1200. */
  min: number;
  max: number;
  /** Typical value, used to seed the input. */
  seed: number;
  bands?: Band[];
  /** When true this field drives the reading's overall in-range colour. */
  primary?: boolean;
  /**
   * Unit for this field when it differs from the metric's own — pulse recorded
   * alongside blood pressure is in bpm, not mmHg. Only for unit-invariant fields.
   */
  unit?: string;
};

export type MetricDef = {
  key: MetricKey;
  label: string;
  shortLabel: string;
  icon: IconName;
  /** One line describing what gets logged, shown under the screen title. */
  blurb: string;
  canonicalUnit: string;
  fields: MetricField[];
  contexts?: readonly { key: string; label: string }[];
  contextLabel?: string;
  defaultContext?: string;
  /** Field plotted on the metric's chart. */
  chartFields: FieldKey[];
  learn: { what: string; ranges: { label: string; value: string }[]; tips: string[] };
};


export const METRICS: Record<MetricKey, MetricDef> = {
  bp: {
    key: 'bp',
    label: 'Blood pressure',
    shortLabel: 'BP',
    icon: 'heart',
    blurb: 'Systolic over diastolic, plus pulse if your monitor shows it.',
    canonicalUnit: 'mmHg',
    fields: [
      {
        key: 'v1',
        label: 'Systolic (top number)',
        shortLabel: 'Sys',
        min: 50,
        max: 260,
        seed: 120,
        bands: SYSTOLIC_BANDS,
        primary: true,
      },
      {
        key: 'v2',
        label: 'Diastolic (bottom number)',
        shortLabel: 'Dia',
        min: 30,
        max: 180,
        seed: 80,
        bands: DIASTOLIC_BANDS,
        primary: true,
      },
      {
        key: 'v3',
        label: 'Pulse',
        shortLabel: 'Pulse',
        optional: true,
        min: 30,
        max: 220,
        seed: 72,
        bands: PULSE_BANDS,
        unit: 'bpm',
      },
    ],
    contexts: BP_CONTEXTS,
    contextLabel: 'When',
    chartFields: ['v1', 'v2'],
    learn: {
      what: 'Blood pressure is the force of blood against your artery walls. The top number (systolic) is the pressure when your heart beats; the bottom number (diastolic) is the pressure between beats.',
      ranges: [
        { label: 'Normal', value: 'under 120 / under 80' },
        { label: 'Elevated to stage 1', value: '120–139 / 80–89' },
        { label: 'Stage 2 high', value: '140–179 / 90–119' },
        { label: 'Seek urgent care', value: '180+ / 120+' },
        { label: 'Low', value: 'under 90 / under 60' },
      ],
      tips: [
        'Sit quietly for five minutes first, feet flat, arm supported at heart height.',
        'Avoid caffeine, smoking and exercise for 30 minutes beforehand.',
        'Take two readings a minute apart and log both — single readings vary a lot.',
      ],
    },
  },
  glucose: {
    key: 'glucose',
    label: 'Blood sugar',
    shortLabel: 'Sugar',
    icon: 'droplet',
    blurb: 'Log the number and when you took it — targets differ by time of day.',
    canonicalUnit: 'mg/dL',
    fields: [
      { key: 'v1', label: 'Blood sugar', shortLabel: 'Sugar', min: 20, max: 700, seed: 95, primary: true },
    ],
    contexts: GLUCOSE_CONTEXTS,
    contextLabel: 'When',
    defaultContext: 'fasting',
    chartFields: ['v1'],
    learn: {
      what: 'Blood sugar (glucose) is the fuel your cells run on. How high it should be depends on when you measure — before a meal, after a meal, or at bedtime.',
      ranges: [
        { label: 'Fasting, normal', value: '70–99 mg/dL' },
        { label: 'Fasting, prediabetes range', value: '100–125 mg/dL' },
        { label: 'Fasting, diabetes range', value: '126 mg/dL and above' },
        { label: '2 hours after a meal, normal', value: 'under 140 mg/dL' },
        { label: 'Low (treat right away)', value: 'under 70 mg/dL' },
      ],
      tips: [
        'Wash and dry your hands first — food residue skews finger-stick readings.',
        'Note what you ate in the entry. Context is what makes the number useful later.',
        'Post-meal readings are usually taken two hours after the first bite.',
      ],
    },
  },
  weight: {
    key: 'weight',
    label: 'Weight',
    shortLabel: 'Weight',
    icon: 'scale',
    blurb: 'Best measured at the same time of day, on the same scale.',
    canonicalUnit: 'kg',
    fields: [{ key: 'v1', label: 'Weight', shortLabel: 'Weight', min: 2, max: 400, seed: 70 }],
    chartFields: ['v1'],
    learn: {
      what: 'Weight on its own says little; the trend over weeks is what matters. Sudden changes — a few kilos in days — are worth mentioning to your doctor, especially with heart or kidney conditions.',
      ranges: [{ label: 'Healthy range', value: 'set with your doctor — it depends on height, build and health' }],
      tips: [
        'Weigh yourself in the morning, after the toilet, before eating.',
        'Same scale, same surface, similar clothing.',
        'Weekly is plenty for most people; daily swings are mostly water.',
      ],
    },
  },
  hr: {
    key: 'hr',
    label: 'Heart rate',
    shortLabel: 'Pulse',
    icon: 'pulse',
    blurb: 'Resting beats per minute.',
    canonicalUnit: 'bpm',
    fields: [
      {
        key: 'v1',
        label: 'Heart rate',
        shortLabel: 'BPM',
        min: 30,
        max: 220,
        seed: 72,
        bands: PULSE_BANDS,
        primary: true,
      },
    ],
    chartFields: ['v1'],
    learn: {
      what: 'Your resting heart rate is how many times your heart beats per minute while you are calm and still. A lower resting rate often means a more efficient heart.',
      ranges: [
        { label: 'Typical resting adult', value: '60–100 bpm' },
        { label: 'Common in trained athletes', value: '40–60 bpm' },
        { label: 'Worth asking about', value: 'under 50 or over 110 at rest' },
      ],
      tips: [
        'Measure after sitting still for five minutes.',
        'Count for 30 seconds and double it, or use your monitor.',
        'Fever, pain, caffeine and anxiety all raise it temporarily.',
      ],
    },
  },
  temp: {
    key: 'temp',
    label: 'Temperature',
    shortLabel: 'Temp',
    icon: 'thermometer',
    blurb: 'Body temperature. Note where you measured it in the note field.',
    canonicalUnit: '°C',
    fields: [
      {
        key: 'v1',
        label: 'Temperature',
        shortLabel: 'Temp',
        min: 30,
        max: 44,
        seed: 36.6,
        bands: TEMP_BANDS,
        primary: true,
      },
    ],
    chartFields: ['v1'],
    learn: {
      what: 'Body temperature varies through the day and by where it is measured — mouth, ear, forehead and armpit all read slightly differently.',
      ranges: [
        { label: 'Typical', value: '36.1–37.2 °C (97–99 °F)' },
        { label: 'Fever', value: '38 °C (100.4 °F) and above' },
        { label: 'Low body temperature', value: 'under 35 °C (95 °F) — seek care' },
      ],
      tips: [
        'Use the same thermometer and the same site each time.',
        'Wait 15 minutes after a hot or cold drink for oral readings.',
        'Log the site in the note — an ear reading is not the same as an armpit one.',
      ],
    },
  },
  spo2: {
    key: 'spo2',
    label: 'Oxygen (SpO₂)',
    shortLabel: 'SpO₂',
    icon: 'lungs',
    blurb: 'Blood oxygen saturation from a pulse oximeter.',
    canonicalUnit: '%',
    fields: [
      {
        key: 'v1',
        label: 'Oxygen saturation',
        shortLabel: 'SpO₂',
        min: 50,
        max: 100,
        seed: 98,
        bands: SPO2_BANDS,
        primary: true,
      },
      {
        key: 'v2',
        label: 'Pulse',
        shortLabel: 'Pulse',
        optional: true,
        min: 30,
        max: 220,
        seed: 72,
        bands: PULSE_BANDS,
        unit: 'bpm',
      },
    ],
    chartFields: ['v1'],
    learn: {
      what: 'SpO₂ is the percentage of your red blood cells carrying oxygen, measured by a clip on your fingertip.',
      ranges: [
        { label: 'Normal', value: '95–100%' },
        { label: 'Borderline', value: '91–94%' },
        { label: 'Low — contact your doctor', value: '90% or below' },
      ],
      tips: [
        'Warm hands read better than cold ones. Remove nail polish.',
        'Keep still and wait for the number to settle for 30 seconds.',
        'If you have a lung condition, your doctor may set a different target.',
      ],
    },
  },
};

export const METRIC_ORDER: MetricKey[] = ['bp', 'glucose', 'weight', 'hr', 'temp', 'spo2'];

export function isMetricKey(value: unknown): value is MetricKey {
  return typeof value === 'string' && value in METRICS;
}

/** Bands for a field, taking the reading's context into account. */
export function bandsFor(
  metric: MetricKey,
  field: FieldKey,
  context?: string | null
): Band[] | undefined {
  if (metric === 'glucose' && field === 'v1') {
    return GLUCOSE_BANDS[context ?? 'random'] ?? GLUCOSE_BANDS.random;
  }
  return METRICS[metric].fields.find((f) => f.key === field)?.bands;
}

/** The reading's overall level: the worst level across its primary fields. */
export function classifyReading(
  metric: MetricKey,
  values: Partial<Record<FieldKey, number | null>>,
  context?: string | null
): RangeLevel | null {
  const def = METRICS[metric];
  const levels = def.fields
    .filter((f) => f.primary)
    .map((f) => {
      const value = values[f.key];
      if (value === null || value === undefined) return null;
      const bands = bandsFor(metric, f.key, context);
      return bands ? levelFromBands(bands, value) : null;
    });
  return worstLevel(levels);
}

export function contextLabel(metric: MetricKey, context?: string | null): string | null {
  if (!context) return null;
  return METRICS[metric].contexts?.find((c) => c.key === context)?.label ?? null;
}

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------

/** Glucose molar mass is 180.156 g/mol, so 1 mmol/L = 18.0156 mg/dL. */
const MGDL_PER_MMOL = 18.0156;
const LB_PER_KG = 2.2046226218;

export function displayUnit(metric: MetricKey, prefs: UnitPrefs): string {
  switch (metric) {
    case 'glucose':
      return prefs.glucose;
    case 'weight':
      return prefs.weight;
    case 'temp':
      return prefs.temp === 'C' ? '°C' : '°F';
    default:
      return METRICS[metric].canonicalUnit;
  }
}

/** The unit shown next to one field, which can differ from the metric's own. */
export function fieldUnit(metric: MetricKey, field: MetricField, prefs: UnitPrefs): string {
  return field.unit ?? displayUnit(metric, prefs);
}

/** Canonical value -> the number shown to the user. */
export function toDisplay(metric: MetricKey, value: number, prefs: UnitPrefs): number {
  switch (metric) {
    case 'glucose':
      return prefs.glucose === 'mmol/L' ? value / MGDL_PER_MMOL : value;
    case 'weight':
      return prefs.weight === 'lb' ? value * LB_PER_KG : value;
    case 'temp':
      return prefs.temp === 'F' ? value * (9 / 5) + 32 : value;
    default:
      return value;
  }
}

/** The number the user typed -> canonical value for storage. */
export function fromDisplay(metric: MetricKey, value: number, prefs: UnitPrefs): number {
  switch (metric) {
    case 'glucose':
      return prefs.glucose === 'mmol/L' ? value * MGDL_PER_MMOL : value;
    case 'weight':
      return prefs.weight === 'lb' ? value / LB_PER_KG : value;
    case 'temp':
      return prefs.temp === 'F' ? (value - 32) * (5 / 9) : value;
    default:
      return value;
  }
}

export function decimalsFor(metric: MetricKey, prefs: UnitPrefs): number {
  switch (metric) {
    case 'glucose':
      return prefs.glucose === 'mmol/L' ? 1 : 0;
    case 'weight':
      return 1;
    case 'temp':
      return 1;
    default:
      return 0;
  }
}

export function stepFor(metric: MetricKey, prefs: UnitPrefs): number {
  switch (metric) {
    case 'glucose':
      return prefs.glucose === 'mmol/L' ? 0.1 : 1;
    case 'weight':
      return prefs.weight === 'lb' ? 0.2 : 0.1;
    case 'temp':
      return 0.1;
    default:
      return 1;
  }
}

/** Formats a canonical value in the user's units, without the unit suffix. */
export function formatValue(metric: MetricKey, value: number, prefs: UnitPrefs): string {
  const decimals = decimalsFor(metric, prefs);
  const shown = toDisplay(metric, value, prefs);
  return shown.toFixed(decimals);
}

/** "120/80" for blood pressure, "5.4" for a single-field metric. */
export function formatReadingValue(
  metric: MetricKey,
  values: Partial<Record<FieldKey, number | null>>,
  prefs: UnitPrefs
): string {
  if (metric === 'bp') {
    const sys = values.v1 ?? null;
    const dia = values.v2 ?? null;
    if (sys === null || dia === null) return sys !== null ? `${Math.round(sys)}` : '—';
    return `${Math.round(sys)}/${Math.round(dia)}`;
  }
  const primary = values.v1;
  if (primary === null || primary === undefined) return '—';
  return formatValue(metric, primary, prefs);
}

/** Input bounds converted into the user's units, for validation messages. */
export function displayBounds(
  metric: MetricKey,
  field: MetricField,
  prefs: UnitPrefs
): { min: number; max: number } {
  const a = toDisplay(metric, field.min, prefs);
  const b = toDisplay(metric, field.max, prefs);
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

/** "90–119" — the in-range window for a field, in the user's units. */
export function describeNormalRange(
  metric: MetricKey,
  field: FieldKey,
  context: string | null | undefined,
  prefs: UnitPrefs
): string | null {
  const bands = bandsFor(metric, field, context);
  if (!bands) return null;

  const index = bands.findIndex((band) => band.level === 'normal');
  if (index === -1) return null;

  const decimals = decimalsFor(metric, prefs);
  const lower = index > 0 ? bands[index - 1].upTo : null;
  const upper = bands[index].upTo;

  const fmt = (value: number) => toDisplay(metric, value, prefs).toFixed(decimals);

  if (lower === null && upper === null) return null;
  if (lower === null) return `under ${fmt((upper as number) + (decimals === 0 ? 1 : 0.1))}`;
  if (upper === null) return `${fmt(lower + (decimals === 0 ? 1 : 0.1))} and above`;
  return `${fmt(lower + (decimals === 0 ? 1 : 0.1))}–${fmt(upper)}`;
}
