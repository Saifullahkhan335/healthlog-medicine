/**
 * Symptom catalogue. Severity is always 1–5, but the wording of the scale
 * changes per symptom so the log reads naturally ("Very low" mood, not
 * "severity 1 mood"). `higherIsBetter` flips the colour so a good mood day is
 * never painted red.
 */

import type { IconName } from '@/lib/icons';

export type SymptomDef = {
  key: string;
  label: string;
  icon: IconName;
  scale: [string, string, string, string, string];
  higherIsBetter?: boolean;
  /** Symptoms a clinician would want to hear about promptly. */
  urgent?: boolean;
};

const SEVERITY: [string, string, string, string, string] = [
  'Very mild',
  'Mild',
  'Moderate',
  'Severe',
  'Very severe',
];

export const SYMPTOMS: SymptomDef[] = [
  { key: 'headache', label: 'Headache', icon: 'brain', scale: SEVERITY },
  { key: 'dizziness', label: 'Dizziness', icon: 'tornado', scale: SEVERITY },
  { key: 'fatigue', label: 'Fatigue', icon: 'battery', scale: SEVERITY },
  { key: 'nausea', label: 'Nausea', icon: 'sick', scale: SEVERITY },
  { key: 'chest_pain', label: 'Chest pain', icon: 'heart', scale: SEVERITY, urgent: true },
  {
    key: 'breathlessness',
    label: 'Shortness of breath',
    icon: 'lungs',
    scale: SEVERITY,
    urgent: true,
  },
  { key: 'palpitations', label: 'Palpitations', icon: 'bolt', scale: SEVERITY },
  { key: 'pain', label: 'Pain', icon: 'bandage', scale: SEVERITY },
  { key: 'swelling', label: 'Swelling', icon: 'droplet', scale: SEVERITY },
  { key: 'blurred_vision', label: 'Blurred vision', icon: 'eye', scale: SEVERITY },
  { key: 'cough', label: 'Cough', icon: 'lungs', scale: SEVERITY },
  { key: 'numbness', label: 'Numbness or tingling', icon: 'fingers', scale: SEVERITY },
  { key: 'heartburn', label: 'Heartburn', icon: 'flame', scale: SEVERITY },
  { key: 'anxiety', label: 'Anxiety', icon: 'storm', scale: SEVERITY },
  {
    key: 'mood',
    label: 'Mood',
    icon: 'smile',
    scale: ['Very low', 'Low', 'Okay', 'Good', 'Very good'],
    higherIsBetter: true,
  },
  {
    key: 'sleep',
    label: 'Sleep quality',
    icon: 'bed',
    scale: ['Very poor', 'Poor', 'Okay', 'Good', 'Very good'],
    higherIsBetter: true,
  },
  {
    key: 'appetite',
    label: 'Appetite',
    icon: 'food',
    scale: ['Very poor', 'Poor', 'Okay', 'Good', 'Very good'],
    higherIsBetter: true,
  },
  { key: 'other', label: 'Something else', icon: 'note', scale: SEVERITY },
];

const BY_KEY = new Map(SYMPTOMS.map((s) => [s.key, s]));

export function getSymptom(key: string): SymptomDef {
  return BY_KEY.get(key) ?? { key, label: key, icon: 'note', scale: SEVERITY };
}

export function severityLabel(key: string, severity: number): string {
  const def = getSymptom(key);
  return def.scale[Math.min(4, Math.max(0, severity - 1))];
}

/** Theme colour key for a severity chip. */
export function severityColor(
  key: string,
  severity: number
): 'normal' | 'borderline' | 'high' | 'critical' {
  const def = getSymptom(key);
  const level = def.higherIsBetter ? 6 - severity : severity;
  if (level <= 1) return 'normal';
  if (level === 2) return 'borderline';
  if (level <= 4) return 'high';
  return 'critical';
}
