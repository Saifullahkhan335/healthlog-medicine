import { StyleSheet, View } from 'react-native';

import { Sparkline } from '@/components/charts/sparkline';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { RangeBadge } from '@/components/ui/range-badge';
import { Spacing, VIVID } from '@/constants/theme';
import { readingLevel, readingValues, type Reading } from '@/data/readings';
import { useTheme, useTone } from '@/hooks/use-theme';
import { relativeTime } from '@/lib/datetime';
import {
  contextLabel,
  displayUnit,
  formatReadingValue,
  METRICS,
  toDisplay,
  type MetricKey,
  type UnitPrefs,
} from '@/lib/metrics';
import { fieldValues } from '@/lib/stats';
import { METRIC_TONE } from '@/lib/tones';

export type MetricCardProps = {
  metric: MetricKey;
  latest: Reading | undefined;
  history: Reading[];
  prefs: UnitPrefs;
  onPress: () => void;
  onLog: () => void;
};

/**
 * One measure at a glance, laid out like a Health summary card: the category
 * in its colour with the time on the right, then the latest value in large
 * rounded type beside its recent shape, then how it sat against its range.
 */
export function MetricCard({ metric, latest, history, prefs, onPress, onLog }: MetricCardProps) {
  const theme = useTheme();
  const tone = METRIC_TONE[metric];
  const accent = useTone(tone);
  const def = METRICS[metric];
  const level = latest ? readingLevel(latest) : null;

  // For a metric whose targets depend on context (blood sugar), mixing fasting and
  // post-meal readings into one line produces a sawtooth that means nothing. Track
  // the context of the latest reading instead, so the spark matches the number above it.
  const comparable =
    def.contexts && latest?.context
      ? history.filter((reading) => reading.context === latest.context)
      : history;
  const spark = fieldValues(comparable, def.chartFields[0])
    .slice(-14)
    .map((value) => toDisplay(metric, value, prefs));
  const context = latest ? contextLabel(metric, latest.context) : null;

  const header = (
    <View style={styles.header}>
      <Icon name={def.icon} size={16} color={accent} weight="semibold" />
      <ThemedText type="subheadline" weight="600" color={accent} numberOfLines={1} style={styles.label}>
        {def.label}
      </ThemedText>
      {latest ? (
        <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1}>
          {relativeTime(latest.takenAt)}
        </ThemedText>
      ) : null}
      <Icon name="chevron" size={13} color={theme.textTertiary} weight="semibold" />
    </View>
  );

  if (!latest) {
    return (
      <Card
        onPress={onLog}
        accessibilityLabel={`${def.label}, nothing logged yet`}
        accessibilityHint="Opens the log screen">
        {header}
        <View style={styles.emptyBody}>
          <ThemedText type="subheadline" themeColor="textSecondary" style={styles.flex}>
            No readings yet. Your first one starts the trend.
          </ThemedText>
          <Button label="Log" icon="plus" size="sm" variant="tinted" tone={tone} onPress={onLog} />
        </View>
      </Card>
    );
  }

  const valueText = formatReadingValue(metric, readingValues(latest), prefs);
  const unit = displayUnit(metric, prefs);

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${def.label}, ${valueText} ${unit}, ${relativeTime(latest.takenAt)}${level ? `, ${level}` : ''}`}
      accessibilityHint="Opens the full history and chart">
      {header}

      <View style={styles.body}>
        <View style={styles.valueBlock}>
          <View style={styles.valueRow}>
            <ThemedText
              type="value"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              style={styles.value}>
              {valueText}
            </ThemedText>
            <ThemedText type="subheadline" weight="600" themeColor="textSecondary">
              {unit}
            </ThemedText>
          </View>
          <View style={styles.footer}>
            {level ? <RangeBadge level={level} /> : null}
            {context ? (
              <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
                {context}
              </ThemedText>
            ) : null}
          </View>
        </View>
        {spark.length > 1 ? (
          <Sparkline values={spark} color={accent} dotColor={level ? theme[VIVID[level]] : accent} width={104} height={52} />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.oneHalf },
  label: { flex: 1 },
  flex: { flex: 1 },
  body: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.twoHalf },
  valueBlock: { flex: 1, gap: Spacing.two },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.oneHalf },
  value: { flexShrink: 1, minWidth: 0 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  emptyBody: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf },
});
