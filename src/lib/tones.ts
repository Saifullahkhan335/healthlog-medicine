/**
 * Which category colour each part of the app wears. Keeping this in one place
 * means a measure is the same colour on its quick-log tile, its card, its chart
 * line and its row in a list — the way Heart is always red in Health.
 */

import type { Tone } from '@/constants/theme';
import type { MetricKey } from '@/lib/metrics';

export const METRIC_TONE: Record<MetricKey, Tone> = {
  bp: 'pink',
  glucose: 'blue',
  weight: 'purple',
  hr: 'red',
  temp: 'orange',
  spo2: 'cyan',
};

export const FEATURE_TONE = {
  medications: 'teal',
  symptoms: 'indigo',
  reminders: 'red',
  reports: 'blue',
  prep: 'green',
  learn: 'orange',
  settings: 'gray',
  privacy: 'blue',
  streak: 'orange',
} as const satisfies Record<string, Tone>;

/** Learn articles cycle through calm, cool tones. */
export const ARTICLE_TONES: readonly Tone[] = ['cyan', 'green', 'blue', 'mint', 'indigo'];

/** A symptom's tile colour follows how it feels, not which symptom it is. */
export function symptomTone(key: string): Tone {
  if (key === 'mood' || key === 'sleep' || key === 'appetite') return 'mint';
  if (key === 'chest_pain' || key === 'breathlessness') return 'red';
  return 'indigo';
}
