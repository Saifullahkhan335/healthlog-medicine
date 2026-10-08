import { StyleSheet, View } from 'react-native';

import { ProgressRings, type RingSpec } from '@/components/charts/progress-ring';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing, type Tone } from '@/constants/theme';
import { useTone } from '@/hooks/use-theme';
import { FEATURE_TONE } from '@/lib/tones';

export type TodayRingsProps = {
  greeting: string;
  date: string;
  readings: { logged: number; tracked: number };
  /** Null when no medication is scheduled today. */
  doses: { taken: number; total: number } | null;
  streak: number;
};

const READINGS_TONE: Tone = 'pink';

/**
 * The day at a glance, in the spirit of Fitness's Activity rings: one ring for
 * the measures logged today and one for doses taken. Closing them is the goal.
 */
export function TodayRings({ greeting, date, readings, doses, streak }: TodayRingsProps) {
  const rings: RingSpec[] = [
    { tone: READINGS_TONE, progress: readings.tracked ? readings.logged / readings.tracked : 0 },
  ];
  if (doses) rings.push({ tone: FEATURE_TONE.medications, progress: doses.taken / doses.total });

  const allDone =
    readings.logged >= readings.tracked && (!doses || doses.taken >= doses.total);

  return (
    <Card glow={READINGS_TONE} style={styles.card}>
      <View>
        <ThemedText type="footnote" weight="600" themeColor="textSecondary" style={styles.upper}>
          {date}
        </ThemedText>
        <ThemedText type="title2" numberOfLines={2}>
          {greeting}
        </ThemedText>
      </View>

      <View style={styles.row}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Today: ${readings.logged} of ${readings.tracked} measures logged${doses ? `, ${doses.taken} of ${doses.total} doses taken` : ''}.`}>
          <ProgressRings rings={rings} size={116} stroke={15} />
        </View>

        <View style={styles.legend}>
          <Legend tone={READINGS_TONE} label="Readings" value={readings.logged} total={readings.tracked} />
          {doses ? (
            <Legend tone={FEATURE_TONE.medications} label="Medicines" value={doses.taken} total={doses.total} />
          ) : null}
          <StreakLine streak={streak} allDone={allDone} />
          {!allDone ? (
            <ThemedText type="footnote" themeColor="textSecondary">
              {nudge(readings, doses)}
            </ThemedText>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

function nudge(readings: TodayRingsProps['readings'], doses: TodayRingsProps['doses']): string {
  const readingsLeft = Math.max(0, readings.tracked - readings.logged);
  const dosesLeft = doses ? Math.max(0, doses.total - doses.taken) : 0;
  const parts = [
    readingsLeft ? `${readingsLeft} reading${readingsLeft === 1 ? '' : 's'}` : null,
    dosesLeft ? `${dosesLeft} dose${dosesLeft === 1 ? '' : 's'}` : null,
  ].filter(Boolean);
  return `${parts.join(' and ')} to close your ring${doses ? 's' : ''}`;
}

function Legend({ tone, label, value, total }: { tone: Tone; label: string; value: number; total: number }) {
  const color = useTone(tone);
  return (
    <View>
      <ThemedText type="footnote" weight="600" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="valueSmall" color={color}>
        {value}
        <ThemedText type="subheadline" weight="700" color={color}>
          /{total}
        </ThemedText>
      </ThemedText>
    </View>
  );
}

function StreakLine({ streak, allDone }: { streak: number; allDone: boolean }) {
  const flame = useTone(FEATURE_TONE.streak);
  if (allDone) {
    return (
      <View style={styles.streak}>
        <Icon name="star" size={15} color={flame} weight="semibold" animation={{ effect: { type: 'bounce' } }} />
        <ThemedText type="footnote" weight="600">
          All done for today
        </ThemedText>
      </View>
    );
  }
  if (streak < 2) return null;
  return (
    <View style={styles.streak}>
      <Icon name="flame" size={15} color={flame} weight="semibold" />
      <ThemedText type="footnote" weight="600">
        {streak}-day streak
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: Spacing.three, paddingVertical: Spacing.threeHalf },
  upper: { textTransform: 'uppercase', letterSpacing: 0.4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.threeHalf },
  legend: { flex: 1, gap: Spacing.twoHalf },
  streak: { flexDirection: 'row', alignItems: 'center', gap: Spacing.oneHalf },
});
