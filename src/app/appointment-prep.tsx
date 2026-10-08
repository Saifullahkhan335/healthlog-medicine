import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Stat, StatRow } from '@/components/ui/stat';
import { TextField } from '@/components/ui/text-field';
import { HitSize, Spacing, Swatches } from '@/constants/theme';
import { useAdherence } from '@/data/medications';
import { addPrepItem, deletePrepItem, togglePrepItem, usePrepItems } from '@/data/prep';
import { useAllReadings } from '@/data/readings';
import { useSymptomLogs } from '@/data/symptom-logs';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { endOfDay, rangeStart } from '@/lib/datetime';
import { displayUnit, formatValue, METRIC_ORDER, METRICS } from '@/lib/metrics';
import { useUnits } from '@/lib/settings';
import { flaggedReadings, summarizeField, timeInRange, trendLabel } from '@/lib/stats';
import { haptics } from '@/lib/haptics';
import { getSymptom } from '@/lib/symptoms';
import { FEATURE_TONE, METRIC_TONE, symptomTone } from '@/lib/tones';

const TONE = FEATURE_TONE.prep;

const SUGGESTED = [
  'Are my readings where you want them?',
  'Should I change how or when I measure?',
  'Is any of my medication causing these symptoms?',
  'What number should make me call you?',
  'When should I come back?',
];

export default function AppointmentPrepScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useSQLiteContext();
  const prefs = useUnits();
  const now = useNow();

  const { data: readings } = useAllReadings('30d');
  const { data: symptoms } = useSymptomLogs('30d');
  const { data: items } = usePrepItems();
  const { data: adherence } = useAdherence(rangeStart('30d', now), endOfDay(now));

  const [draft, setDraft] = useState('');

  const all = readings ?? [];
  const groups = METRIC_ORDER.map((metric) => ({
    metric,
    readings: all.filter((reading) => reading.metric === metric),
  })).filter((group) => group.readings.length > 0);

  const flagged = flaggedReadings(all);
  const openItems = (items ?? []).filter((item) => !item.done);
  const doneItems = (items ?? []).filter((item) => item.done);

  const topSymptoms = [...new Map<string, number>(
    (symptoms ?? []).reduce<[string, number][]>((acc, log) => {
      const existing = acc.find(([key]) => key === log.symptom);
      if (existing) existing[1] += 1;
      else acc.push([log.symptom, 1]);
      return acc;
    }, [])
  ).entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const add = async (text: string) => {
    if (!text.trim()) return;
    await addPrepItem(db, text);
    haptics.light();
    setDraft('');
  };

  return (
    <Screen
      glow={TONE}
      footer={
        <Button label="Build the Report" onPress={() => router.push('/reports')} icon="document" size="lg" tone={TONE} full />
      }>
      <Card glow={TONE} style={styles.hero}>
        <IconTile icon="stethoscope" tone={TONE} size={52} />
        <View style={styles.flex}>
          <ThemedText type="title3" weight="700">
            Your last 30 days
          </ThemedText>
          <ThemedText type="subheadline" themeColor="textSecondary">
            The numbers you are most likely to be asked about. Read them out, or hand over the report.
          </ThemedText>
        </View>
      </Card>

      {groups.length > 0 ? (
        <Section title="Averages" variant="large">
          <ListGroup>
            {groups.map((group) => {
              const def = METRICS[group.metric];
              const primary = summarizeField(group.readings, def.chartFields[0]);
              const secondary = def.chartFields[1] ? summarizeField(group.readings, def.chartFields[1]) : null;
              const inRange = timeInRange(group.readings);
              const trend = trendLabel(primary.trend, group.metric);
              const fmt = (value: number | null) => (value === null ? '—' : formatValue(group.metric, value, prefs));
              return (
                <ListRow
                  key={group.metric}
                  icon={def.icon}
                  tone={METRIC_TONE[group.metric]}
                  title={def.label}
                  subtitle={[
                    `${group.readings.length} reading${group.readings.length === 1 ? '' : 's'}`,
                    inRange !== null ? `${Math.round(inRange * 100)}% in range` : null,
                    trend ? trend.toLowerCase() : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  value={`${secondary ? `${fmt(primary.average)}/${fmt(secondary.average)}` : fmt(primary.average)} ${displayUnit(group.metric, prefs)}`}
                />
              );
            })}
          </ListGroup>
        </Section>
      ) : (
        <Card>
          <ThemedText type="headline">No readings in the last 30 days</ThemedText>
          <ThemedText type="subheadline" themeColor="textSecondary">
            Even a handful before your visit gives the conversation something to stand on.
          </ThemedText>
        </Card>
      )}

      <Card>
        <StatRow>
          <Stat label="Out of range" value={`${flagged.length}`} caption="worth mentioning" color={flagged.length ? theme.high : undefined} />
          <Stat label="Symptoms" value={`${(symptoms ?? []).length}`} caption="entries" />
          {adherence && adherence.rate !== null ? (
            <Stat label="Doses taken" value={`${Math.round(adherence.rate * 100)}`} unit="%" />
          ) : null}
        </StatRow>
      </Card>

      {topSymptoms.length > 0 ? (
        <Section title="What you have been feeling">
          <View style={styles.chips}>
            {topSymptoms.map(([key, count]) => (
              <View key={key} style={[styles.symptomPill, { backgroundColor: theme.card }]}>
                <Icon name={getSymptom(key).icon} size={15} color={Swatches[symptomTone(key)].to} weight="semibold" />
                <ThemedText type="subheadline" weight="500">
                  {getSymptom(key).label}
                </ThemedText>
                <View style={[styles.count, { backgroundColor: theme.fill }]}>
                  <ThemedText type="caption" weight="700" themeColor="textSecondary">
                    {count}×
                  </ThemedText>
                </View>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="Questions to Ask" variant="large" footer="These appear on the report you share.">
        <ListGroup inset="icon">
          {openItems.length === 0 && doneItems.length === 0 ? (
            <ListRow icon="questions" tone={TONE} title="No questions yet" subtitle="Add your own below, or tap a suggestion." />
          ) : null}
          {[...openItems, ...doneItems].map((item) => (
            <View key={item.id} style={styles.questionRow}>
              <Pressable
                onPress={() => {
                  haptics.selection();
                  void togglePrepItem(db, item.id, !item.done);
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: item.done }}
                accessibilityLabel={item.text}
                hitSlop={8}
                style={styles.checkWrap}>
                {item.done ? (
                  <Icon name="checkCircle" size={26} color={theme.tint} weight="semibold" animation={{ effect: { type: 'bounce' } }} />
                ) : (
                  <View style={[styles.checkbox, { borderColor: theme.textTertiary }]} />
                )}
              </Pressable>
              <ThemedText
                type="body"
                themeColor={item.done ? 'textTertiary' : 'text'}
                style={[styles.flex, item.done && styles.struck]}>
                {item.text}
              </ThemedText>
              <Pressable
                onPress={() => void deletePrepItem(db, item.id)}
                accessibilityRole="button"
                accessibilityLabel={`Remove: ${item.text}`}
                hitSlop={8}
                style={({ pressed }) => [styles.removeButton, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
                <Icon name="close" size={11} color={theme.textSecondary} weight="bold" />
              </Pressable>
            </View>
          ))}
        </ListGroup>

        <TextField
          label="Add a question"
          value={draft}
          onChangeText={setDraft}
          placeholder="Something you want to remember to ask"
          returnKeyType="done"
          onSubmitEditing={() => void add(draft)}
        />
        {draft.trim() ? (
          <Button label="Add Question" onPress={() => void add(draft)} variant="tinted" tone={TONE} icon="plus" />
        ) : null}

        <View style={styles.chips}>
          {SUGGESTED.filter((text) => !(items ?? []).some((item) => item.text === text)).map((text) => (
            <Chip key={text} label={text} onPress={() => void add(text)} icon="plus" tone={TONE} />
          ))}
        </View>
      </Section>

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three, paddingVertical: Spacing.threeHalf },
  flex: { flex: 1, gap: Spacing.one },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  symptomPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.oneHalf,
    borderRadius: 999,
    paddingLeft: Spacing.twoHalf,
    paddingRight: Spacing.oneHalf,
    paddingVertical: Spacing.oneHalf,
  },
  count: { borderRadius: 999, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
    minHeight: HitSize + 4,
  },
  checkWrap: { width: 30, alignItems: 'center' },
  checkbox: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
  struck: { textDecorationLine: 'line-through' },
  removeButton: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
