import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { Stat, StatRow } from '@/components/ui/stat';
import { Spacing } from '@/constants/theme';
import { deleteSymptomLog, useSymptomLogs } from '@/data/symptom-logs';
import { useTheme } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { dayKey, formatTime, RANGE_OPTIONS, relativeDay, type RangeKey } from '@/lib/datetime';
import { getSymptom, severityColor, severityLabel } from '@/lib/symptoms';
import { FEATURE_TONE, symptomTone } from '@/lib/tones';

const TONE = FEATURE_TONE.symptoms;

export default function SymptomsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useSQLiteContext();
  const [range, setRange] = useState<RangeKey>('30d');
  const { data: logs } = useSymptomLogs(range);

  const entries = logs ?? [];
  const daysWithSymptoms = new Set(entries.map((log) => dayKey(log.takenAt))).size;

  const tally = new Map<string, number>();
  for (const log of entries) tally.set(log.symptom, (tally.get(log.symptom) ?? 0) + 1);
  const mostCommon = [...tally.entries()].sort((a, b) => b[1] - a[1])[0];

  const groups = entries.reduce<{ key: string; label: string; items: typeof entries }[]>((acc, log) => {
    const label = relativeDay(log.takenAt);
    const last = acc[acc.length - 1];
    if (last && last.label === label) last.items.push(log);
    else acc.push({ key: `${log.id}`, label, items: [log] });
    return acc;
  }, []);

  const remove = async (id: number) => {
    const ok = await confirm({
      title: 'Delete this symptom entry?',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) await deleteSymptomLog(db, id);
  };

  return (
    <Screen
      glow={TONE}
      footer={
        <Button label="Log a Symptom" onPress={() => router.push('/log/symptom')} icon="plus" size="lg" tone={TONE} full />
      }>
      <Segmented options={RANGE_OPTIONS} value={range} onChange={setRange} accessibilityLabel="Date range" />

      {logs === undefined ? null : entries.length === 0 ? (
        <Card>
          <EmptyState
            icon="note"
            tone={TONE}
            title="No symptoms logged"
            body="Logging how you feel — even on good days — gives your readings the context a doctor needs."
          />
        </Card>
      ) : (
        <>
          <Card>
            <StatRow>
              <Stat label="Entries" value={`${entries.length}`} />
              <Stat label="Days affected" value={`${daysWithSymptoms}`} />
              {mostCommon ? (
                <Stat
                  label="Most logged"
                  value={getSymptom(mostCommon[0]).label}
                  caption={`${mostCommon[1]} time${mostCommon[1] === 1 ? '' : 's'}`}
                />
              ) : null}
            </StatRow>
          </Card>

          <Section title="History" variant="large" footer="Tap an entry to remove it.">
            <View style={styles.history}>
              {groups.map((group) => (
                <View key={group.key} style={styles.group}>
                  <ThemedText type="overline" themeColor="textSecondary" style={styles.dayLabel}>
                    {group.label}
                  </ThemedText>
                  <ListGroup>
                    {group.items.map((log) => {
                      const def = getSymptom(log.symptom);
                      const color = theme[severityColor(def.key, log.severity)];
                      return (
                        <ListRow
                          key={log.id}
                          icon={def.icon}
                          tone={symptomTone(def.key)}
                          title={def.label}
                          subtitle={[formatTime(log.takenAt), log.note].filter(Boolean).join(' · ')}
                          right={
                            <View
                              style={[styles.severity, { backgroundColor: `${color}22` }]}
                              accessibilityLabel={`Severity ${log.severity} of 5`}>
                              <View style={[styles.dot, { backgroundColor: color }]} />
                              <ThemedText type="footnote" weight="600" color={color}>
                                {severityLabel(def.key, log.severity)}
                              </ThemedText>
                            </View>
                          }
                          showChevron={false}
                          onPress={() => void remove(log.id)}
                          accessibilityHint="Opens a confirmation to delete this entry"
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  history: { gap: Spacing.three },
  group: { gap: Spacing.oneHalf },
  dayLabel: { paddingHorizontal: Spacing.three },
  severity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
