import { StyleSheet, View } from 'react-native';

import { ProgressRings } from '@/components/charts/progress-ring';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Stat, StatRow } from '@/components/ui/stat';
import { Spacing } from '@/constants/theme';
import { useTone } from '@/hooks/use-theme';
import { FEATURE_TONE } from '@/lib/tones';

/** Doses taken over a window, as a ring with the percentage inside. */
export function AdherenceCard({
  rate,
  taken,
  skipped,
  missed,
}: {
  rate: number | null;
  taken: number;
  skipped: number;
  missed: number;
}) {
  const accent = useTone(FEATURE_TONE.medications);
  return (
    <Card>
      <View style={styles.adherence}>
        <View>
          <ProgressRings rings={[{ tone: FEATURE_TONE.medications, progress: rate ?? 0 }]} size={86} stroke={12} />
          <View style={styles.ringLabel} pointerEvents="none">
            <ThemedText type="headline" weight="700" color={accent} style={styles.rounded}>
              {rate === null ? '—' : `${Math.round(rate * 100)}%`}
            </ThemedText>
          </View>
        </View>
        <View style={styles.flex}>
          <StatRow>
            <Stat label="Taken" value={`${taken}`} caption={`of ${taken + skipped + missed}`} color={accent} />
            <Stat label="Skipped" value={`${skipped}`} />
            <Stat label="Not logged" value={`${missed}`} />
          </StatRow>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  adherence: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  flex: { flex: 1 },
  ringLabel: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  rounded: { fontVariant: ['tabular-nums'] },
});
