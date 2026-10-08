import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing, VIVID } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LEVEL_LABEL, type RangeLevel } from '@/lib/metrics';
import type { LevelCounts } from '@/lib/stats';

const ORDER: RangeLevel[] = ['low', 'normal', 'borderline', 'high', 'critical'];

export type DistributionBarProps = {
  counts: LevelCounts;
  /** Hides the written breakdown when space is tight. */
  compact?: boolean;
};

/** How a window's readings split across the reference bands. */
export function DistributionBar({ counts, compact = false }: DistributionBarProps) {
  const theme = useTheme();
  if (counts.total === 0) return null;

  const present = ORDER.filter((level) => counts[level] > 0);
  const percent = (level: RangeLevel) => Math.round((counts[level] / counts.total) * 100);

  return (
    <View style={styles.wrap}>
      <View style={[styles.track, { backgroundColor: theme.fill }]}>
        {present.map((level) => (
          <View key={level} style={{ flex: counts[level], backgroundColor: theme[VIVID[level]], borderRadius: 999 }} />
        ))}
      </View>
      {compact ? (
        <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={2}>
          {present.map((level) => `${percent(level)}% ${LEVEL_LABEL[level].toLowerCase()}`).join('  ·  ')}
        </ThemedText>
      ) : (
        <View style={styles.legend}>
          {present.map((level) => (
            <View key={level} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: theme[VIVID[level]] }]} />
              <ThemedText type="footnote" themeColor="textSecondary">
                {LEVEL_LABEL[level]}
              </ThemedText>
              <ThemedText type="footnote" weight="700">
                {percent(level)}%
              </ThemedText>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.twoHalf },
  track: {
    flexDirection: 'row',
    height: 10,
    gap: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.three, rowGap: Spacing.two },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.oneHalf },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
