import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DistributionBar } from '@/components/charts/distribution-bar';
import { Sparkline } from '@/components/charts/sparkline';
import { AdherenceCard } from '@/components/medications/adherence-card';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { RangeBadge } from '@/components/ui/range-badge';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { Stat, StatRow } from '@/components/ui/stat';
import { Spacing } from '@/constants/theme';
import { useAdherence } from '@/data/medications';
import { readingValues, useAllReadings, useLoggedDays, type Reading } from '@/data/readings';
import { useSymptomLogs } from '@/data/symptom-logs';
import { useNow } from '@/hooks/use-now';
import { useTheme, useTone } from '@/hooks/use-theme';
import {
  endOfDay,
  rangeDayCount,
  rangeLabel,
  RANGE_OPTIONS,
  rangeStart,
  relativeTime,
  type RangeKey,
} from '@/lib/datetime';
import {
  displayUnit,
  formatReadingValue,
  formatValue,
  METRIC_ORDER,
  METRICS,
  toDisplay,
  type MetricKey,
  type UnitPrefs,
} from '@/lib/metrics';
import { useUnits } from '@/lib/settings';
import {
  currentStreak,
  dailyMeans,
  daysLogged,
  flaggedReadings,
  levelDistribution,
  summarizeField,
  timeInRange,
  trendLabel,
} from '@/lib/stats';
import { getSymptom, severityLabel } from '@/lib/symptoms';
import { FEATURE_TONE, METRIC_TONE, symptomTone } from '@/lib/tones';

export default function TrendsScreen() {
  const router = useRouter();
  const prefs = useUnits();
  const now = useNow();
  const streakColor = useTone(FEATURE_TONE.streak);
  const [range, setRange] = useState<RangeKey>('30d');

  const { data: readings } = useAllReadings(range);
  const { data: symptoms } = useSymptomLogs(range);
  const { data: loggedDays } = useLoggedDays('90d');
  const { data: adherence } = useAdherence(rangeStart(range), endOfDay(now));

  const all = readings ?? [];
  const groups = METRIC_ORDER.map((metric) => ({
    metric,
    readings: all.filter((reading) => reading.metric === metric),
  })).filter((group) => group.readings.length > 0);

  const windowDays = rangeDayCount(
    range,
    all.length ? Math.min(...all.map((r) => r.takenAt)) : null,
    now
  );
  const logged = daysLogged([
    ...all.map((reading) => reading.takenAt),
    ...(symptoms ?? []).map((log) => log.takenAt),
  ]);
  const flagged = flaggedReadings(all).slice(0, 8);
  const period = rangeLabel(range).toLowerCase();
  const streak = currentStreak(loggedDays ?? [], now);

  return (
    <Screen tab glow="blue">
      <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} accessibilityLabel="Date range" />

      <Card>
        <StatRow>
          <Stat label="Days logged" value={`${logged}`} caption={`of ${windowDays}`} />
          <Stat label="Entries" value={`${all.length + (symptoms?.length ?? 0)}`} caption="readings & symptoms" />
          <Stat
            label="Streak"
            value={`${streak}`}
            unit={streak === 1 ? 'day' : 'days'}
            color={streakColor}
            caption="in a row"
          />
        </StatRow>
      </Card>

      {readings === undefined ? null : groups.length === 0 ? (
        <Card>
          <EmptyState
            icon="chart"
            tone="blue"
            title="Nothing to chart yet"
            body={`No readings in the last ${period}. Log a couple and your trends appear here.`}
            actionLabel="Log a Reading"
            onAction={() => router.push('/')}
          />
        </Card>
      ) : (
        <Section title="Each Measure" variant="large" footer={`Averaged over the last ${period}.`}>
          <View style={styles.cards}>
            {groups.map((group) => (
              <MeasureCard
                key={group.metric}
                metric={group.metric}
                readings={group.readings}
                prefs={prefs}
                onPress={() => router.push(`/metric/${group.metric}`)}
              />
            ))}
          </View>
        </Section>
      )}

      {flagged.length > 0 ? (
        <Section
          title="Worth a Second Look"
          variant="large"
          footer="Readings outside the general reference range. Bring these up with your clinician rather than acting on them alone.">
          <ListGroup>
            {flagged.map(({ reading, level }) => (
              <ListRow
                key={reading.id}
                icon={METRICS[reading.metric].icon}
                tone={METRIC_TONE[reading.metric]}
                title={`${formatReadingValue(reading.metric, readingValues(reading), prefs)} ${displayUnit(reading.metric, prefs)}`}
                subtitle={[METRICS[reading.metric].label, relativeTime(reading.takenAt, now), reading.note]
                  .filter(Boolean)
                  .join(' · ')}
                right={<RangeBadge level={level} />}
                onPress={() => router.push(`/metric/${reading.metric}`)}
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      {symptoms && symptoms.length > 0 ? (
        <Section
          title="Symptoms"
          variant="large"
          action={{ label: 'Show All', onPress: () => router.push('/symptoms') }}>
          <ListGroup>
            {symptoms.slice(0, 5).map((log) => (
              <ListRow
                key={log.id}
                icon={getSymptom(log.symptom).icon}
                tone={symptomTone(log.symptom)}
                title={getSymptom(log.symptom).label}
                subtitle={severityLabel(log.symptom, log.severity)}
                value={relativeTime(log.takenAt, now)}
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      {adherence && adherence.scheduled > 0 ? (
        <Section title="Medication Adherence" variant="large">
          <AdherenceCard
            rate={adherence.rate}
            taken={adherence.taken}
            skipped={adherence.skipped}
            missed={adherence.missed}
          />
        </Section>
      ) : null}

      <Disclaimer />
    </Screen>
  );
}

function MeasureCard({
  metric,
  readings,
  prefs,
  onPress,
}: {
  metric: MetricKey;
  readings: Reading[];
  prefs: UnitPrefs;
  onPress: () => void;
}) {
  const theme = useTheme();
  const tone = METRIC_TONE[metric];
  const accent = useTone(tone);
  const def = METRICS[metric];
  const primary = summarizeField(readings, def.chartFields[0]);
  const secondary = def.chartFields[1] ? summarizeField(readings, def.chartFields[1]) : null;
  const inRange = timeInRange(readings);
  const counts = levelDistribution(readings);
  const spark = dailyMeans(readings, def.chartFields[0]).map((value) => toDisplay(metric, value, prefs));
  const fmt = (value: number | null) => (value === null ? '—' : formatValue(metric, value, prefs));
  const trend = trendLabel(primary.trend, metric);
  const average = secondary ? `${fmt(primary.average)}/${fmt(secondary.average)}` : fmt(primary.average);

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${def.label}: average ${average} ${displayUnit(metric, prefs)}`}
      accessibilityHint="Opens the full chart and history">
      <View style={styles.header}>
        <Icon name={def.icon} size={16} color={accent} weight="semibold" />
        <ThemedText type="subheadline" weight="600" color={accent} style={styles.flex}>
          {def.label}
        </ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary">
          {readings.length} reading{readings.length === 1 ? '' : 's'}
        </ThemedText>
        <Icon name="chevron" size={13} color={theme.textTertiary} weight="semibold" />
      </View>

      <View style={styles.body}>
        <View style={styles.flex}>
          <ThemedText type="footnote" weight="600" themeColor="textSecondary">
            AVERAGE
          </ThemedText>
          <View style={styles.valueRow}>
            <ThemedText type="value" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.shrink}>
              {average}
            </ThemedText>
            <ThemedText type="subheadline" weight="600" themeColor="textSecondary">
              {displayUnit(metric, prefs)}
            </ThemedText>
          </View>
          {trend ? (
            <View style={styles.trend}>
              <Icon
                name={primary.trend === 'rising' ? 'trendUp' : primary.trend === 'falling' ? 'trendDown' : 'trendFlat'}
                size={12}
                color={theme.textSecondary}
                weight="bold"
              />
              <ThemedText type="footnote" themeColor="textSecondary">
                {trend}
              </ThemedText>
            </View>
          ) : null}
        </View>
        {spark.length > 1 ? <Sparkline values={spark} color={accent} width={110} height={56} /> : null}
      </View>

      <StatRow>
        <Stat
          label={
            secondary ? `${def.fields.find((f) => f.key === def.chartFields[0])?.shortLabel ?? ''} range` : 'Range'
          }
          value={`${fmt(primary.min)}–${fmt(primary.max)}`}
        />
        <Stat label="In range" value={inRange === null ? '—' : `${Math.round(inRange * 100)}`} unit={inRange === null ? undefined : '%'} />
      </StatRow>

      {counts.total > 0 ? <DistributionBar counts={counts} compact /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  cards: { gap: Spacing.twoHalf },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.oneHalf },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  body: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.twoHalf },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.oneHalf },
  trend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, marginTop: 2 },
});
