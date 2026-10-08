import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DistributionBar } from '@/components/charts/distribution-bar';
import { MetricChart } from '@/components/charts/metric-chart';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { EmptyState } from '@/components/ui/empty-state';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { RangeBadge } from '@/components/ui/range-badge';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { Stat, StatRow } from '@/components/ui/stat';
import { Spacing } from '@/constants/theme';
import { deleteReading, readingLevel, readingValues, useReadings } from '@/data/readings';
import { useTone } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { formatTime, RANGE_OPTIONS, rangeLabel, relativeDay, type RangeKey } from '@/lib/datetime';
import {
  contextLabel,
  displayUnit,
  formatReadingValue,
  formatValue,
  isMetricKey,
  METRICS,
  type MetricKey,
} from '@/lib/metrics';
import { useUnits } from '@/lib/settings';
import { titleCase } from '@/lib/text';
import { chronological, levelDistribution, summarizeField, timeInRange, trendLabel } from '@/lib/stats';
import { FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

export default function MetricDetailScreen() {
  const params = useLocalSearchParams<{ key?: string }>();
  const metric: MetricKey = isMetricKey(params.key) ? params.key : 'bp';

  const router = useRouter();
  const db = useSQLiteContext();
  const prefs = useUnits();

  const def = METRICS[metric];
  const tone = METRIC_TONE[metric];
  const accent = useTone(tone);
  const unit = displayUnit(metric, prefs);

  const [range, setRange] = useState<RangeKey>('30d');
  const [contextFilter, setContextFilter] = useState<string>(metric === 'glucose' ? 'fasting' : 'all');

  const { data: allReadings } = useReadings(metric, range);
  const readings = (allReadings ?? []).filter(
    (reading) => contextFilter === 'all' || reading.context === contextFilter
  );

  const primary = summarizeField(readings, def.chartFields[0]);
  const secondary = def.chartFields[1] ? summarizeField(readings, def.chartFields[1]) : null;
  const inRange = timeInRange(readings);
  const counts = levelDistribution(readings);
  const trend = trendLabel(primary.trend, metric);

  const fmt = (value: number | null) => (value === null ? '—' : formatValue(metric, value, prefs));
  const pair = (a: number | null, b: number | null) => (secondary ? `${fmt(a)}/${fmt(b)}` : fmt(a));

  const byDay = chronological(readings)
    .reverse()
    .reduce<{ day: string; label: string; items: typeof readings }[]>((groups, reading) => {
      const label = relativeDay(reading.takenAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(reading);
      else groups.push({ day: `${reading.takenAt}`, label, items: [reading] });
      return groups;
    }, []);

  const removeReading = async (id: number) => {
    const ok = await confirm({
      title: 'Delete this reading?',
      message: 'It will be removed from your history and any reports you generate later.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) await deleteReading(db, id);
  };

  const logNew = () => router.push(`/log/${metric}`);

  return (
    <Screen
      glow={tone}
      footer={<Button label={`Log ${titleCase(def.label)}`} onPress={logNew} icon="plus" size="lg" tone={tone} full />}>
      <Stack.Screen options={{ title: def.label }} />

      <View style={styles.filters}>
        <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} accessibilityLabel="Date range" />
        {def.contexts && metric === 'glucose' ? (
          <Segmented
            size="sm"
            options={[{ key: 'all', label: 'All' }, ...def.contexts.map((c) => ({ key: c.key, label: c.label }))]}
            value={contextFilter}
            onChange={setContextFilter}
            accessibilityLabel="Reading context"
          />
        ) : null}
      </View>

      {allReadings === undefined ? null : readings.length === 0 ? (
        <Card>
          <EmptyState
            icon={def.icon}
            tone={tone}
            title={`No ${def.label.toLowerCase()} readings here`}
            body={
              contextFilter !== 'all'
                ? 'Nothing logged for this context in the selected period. Try “All” or a longer range.'
                : 'Once you log a couple of readings, this is where the trend appears.'
            }
          />
        </Card>
      ) : (
        <>
          <Card>
            <View>
              <ThemedText type="footnote" weight="600" themeColor="textSecondary">
                AVERAGE
              </ThemedText>
              <View style={styles.valueRow}>
                <ThemedText type="valueLarge" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.shrink}>
                  {pair(primary.average, secondary?.average ?? null)}
                </ThemedText>
                <ThemedText type="headline" themeColor="textSecondary">
                  {unit}
                </ThemedText>
              </View>
              <ThemedText type="footnote" themeColor="textSecondary">
                Last {rangeLabel(range).toLowerCase()}
                {trend ? ` · ${trend}` : ''}
              </ThemedText>
            </View>
            <MetricChart
              readings={readings}
              metric={metric}
              prefs={prefs}
              tone={tone}
              bandContext={
                metric === 'glucose' && contextFilter === 'all'
                  ? null
                  : contextFilter === 'all'
                    ? undefined
                    : contextFilter
              }
            />
            {metric === 'glucose' && contextFilter === 'all' ? (
              <ThemedText type="footnote" themeColor="textSecondary">
                Target ranges differ by time of day, so they are hidden while contexts are mixed. Pick one
                above to see them.
              </ThemedText>
            ) : null}
          </Card>

          <Card>
            <StatRow>
              <Stat label="Lowest" value={pair(primary.min, secondary?.min ?? null)} />
              <Stat label="Highest" value={pair(primary.max, secondary?.max ?? null)} />
            </StatRow>
            <View style={styles.statDivider} />
            <StatRow>
              <Stat
                label="In range"
                value={inRange === null ? '—' : `${Math.round(inRange * 100)}`}
                unit={inRange === null ? undefined : '%'}
                color={accent}
                caption={`${counts.normal} of ${counts.total} readings`}
              />
              <Stat label="Readings" value={`${readings.length}`} caption={rangeLabel(range)} />
            </StatRow>
          </Card>

          {counts.total > 0 ? (
            <Section title="How the readings sat">
              <Card>
                <DistributionBar counts={counts} />
              </Card>
            </Section>
          ) : null}

          <Section title="History" variant="large" footer="Tap an entry to remove it.">
            <View style={styles.history}>
              {byDay.map((group) => (
                <View key={group.day} style={styles.group}>
                  <ThemedText type="overline" themeColor="textSecondary" style={styles.dayLabel}>
                    {group.label}
                  </ThemedText>
                  <ListGroup inset="text">
                    {group.items.map((reading) => {
                      const level = readingLevel(reading);
                      const context = contextLabel(metric, reading.context);
                      return (
                        <ListRow
                          key={reading.id}
                          title={`${formatReadingValue(metric, readingValues(reading), prefs)} ${unit}`}
                          subtitle={[formatTime(reading.takenAt), context, reading.note].filter(Boolean).join(' · ')}
                          right={level ? <RangeBadge level={level} /> : undefined}
                          showChevron={false}
                          onPress={() => void removeReading(reading.id)}
                          accessibilityHint="Opens a confirmation to delete this reading"
                        />
                      );
                    })}
                  </ListGroup>
                </View>
              ))}
            </View>
          </Section>
        </>
      )}

      <ListGroup>
        <ListRow
          icon="book"
          tone={FEATURE_TONE.learn}
          title={`About ${def.label}`}
          subtitle="What it means and how to measure well"
          onPress={() => router.push(`/learn/${metric}`)}
        />
      </ListGroup>

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: Spacing.two },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.oneHalf },
  shrink: { flexShrink: 1 },
  statDivider: { height: Spacing.one },
  history: { gap: Spacing.three },
  group: { gap: Spacing.oneHalf },
  dayLabel: { paddingHorizontal: Spacing.three },
});
