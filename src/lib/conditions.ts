/**
 * Conditions offered during onboarding. Each one suggests the metrics that
 * condition is usually followed with, so a new user lands on a dashboard that
 * already fits them instead of an empty grid.
 */

import type { MetricKey } from '@/lib/metrics';

export type ConditionDef = {
  key: string;
  label: string;
  suggests: MetricKey[];
};

export const CONDITIONS: ConditionDef[] = [
  { key: 'hypertension', label: 'High blood pressure', suggests: ['bp', 'weight'] },
  { key: 'diabetes_t1', label: 'Type 1 diabetes', suggests: ['glucose', 'weight'] },
  { key: 'diabetes_t2', label: 'Type 2 diabetes', suggests: ['glucose', 'weight', 'bp'] },
  { key: 'prediabetes', label: 'Prediabetes', suggests: ['glucose', 'weight'] },
  { key: 'heart', label: 'Heart condition', suggests: ['bp', 'hr', 'weight'] },
  { key: 'kidney', label: 'Kidney condition', suggests: ['bp', 'weight'] },
  { key: 'thyroid', label: 'Thyroid condition', suggests: ['weight', 'hr'] },
  { key: 'cholesterol', label: 'High cholesterol', suggests: ['bp', 'weight'] },
  { key: 'lung', label: 'Asthma or COPD', suggests: ['spo2', 'hr'] },
  { key: 'pregnancy', label: 'Pregnancy', suggests: ['bp', 'weight'] },
  { key: 'caregiver', label: 'Logging for someone else', suggests: ['bp', 'glucose'] },
  { key: 'general', label: 'Just keeping an eye on things', suggests: ['bp', 'weight'] },
];

export function conditionLabel(key: string): string {
  return CONDITIONS.find((c) => c.key === key)?.label ?? key;
}

export function suggestedMetrics(conditionKeys: string[]): MetricKey[] {
  const picked = new Set<MetricKey>();
  for (const key of conditionKeys) {
    for (const metric of CONDITIONS.find((c) => c.key === key)?.suggests ?? []) {
      picked.add(metric);
    }
  }
  if (picked.size === 0) picked.add('bp');
  return [...picked];
}
