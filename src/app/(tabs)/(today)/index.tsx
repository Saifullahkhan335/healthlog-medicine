import { Stack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ScrollView, StyleSheet, View } from 'react-native';

import { DoseRow } from '@/components/home/dose-row';
import { MetricCard } from '@/components/home/metric-card';
import { QuickLogTile } from '@/components/home/quick-log-tile';
import { TodayRings } from '@/components/home/today-rings';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Spacing, Swatches, toneGradient, type Tone } from '@/constants/theme';
import { clearDoseStatus, setDoseStatus, useDoseSlots, type DoseSlot } from '@/data/medications';
import { useProfile } from '@/data/profile';
import {
  readingLevel,
  readingValues,
  useAllReadings,
  useLatestPerMetric,
  useLoggedDays,
  useRecentReadings,
} from '@/data/readings';
import { useReminders } from '@/data/reminders';
import { useRecentSymptomLogs } from '@/data/symptom-logs';
import { useNow } from '@/hooks/use-now';
import { useTone } from '@/hooks/use-theme';
import { formatTime, relativeDay, relativeTime, startOfDay } from '@/lib/datetime';
import { haptics } from '@/lib/haptics';
import { displayUnit, formatReadingValue, LEVEL_LABEL, METRICS, type MetricKey } from '@/lib/metrics';
import { doseCounts, nextDose, nextReminder } from '@/lib/schedule';
import { useUnits } from '@/lib/settings';
import { currentStreak } from '@/lib/stats';
import { getSymptom, severityLabel } from '@/lib/symptoms';
import { FEATURE_TONE, METRIC_TONE, symptomTone } from '@/lib/tones';

function greeting(now: number): string {
  const hour = new Date(now).getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function TodayScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const prefs = useUnits();
  const now = useNow();

  const { data: profile } = useProfile();
  const { data: latest } = useLatestPerMetric();
  const { data: history } = useAllReadings('30d');
  const { data: slots } = useDoseSlots(now);
  const { data: reminders } = useReminders();
  const { data: loggedDays } = useLoggedDays('90d');
  const { data: recentReadings } = useRecentReadings(6);
  const { data: recentSymptoms } = useRecentSymptomLogs(4);

  const tracked: MetricKey[] = profile?.tracked.length ? profile.tracked : ['bp'];
  const streak = currentStreak(loggedDays ?? [], now);
  const doses = doseCounts(slots ?? [], now);
  const upNextDose = nextDose(slots ?? [], now);
  const upNextReminder = nextReminder(reminders ?? [], now);
  const today = startOfDay(now);
  const loggedToday = tracked.filter((metric) => (latest?.[metric]?.takenAt ?? 0) >= today).length;

  const firstName = profile?.name && profile.name !== 'Me' ? profile.name.split(' ')[0] : null;
  const dateLabel = new Date(now).toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const markDose = (slot: DoseSlot, status: 'taken' | 'skipped') =>
    void setDoseStatus(db, { medicationId: slot.medication.id, slot: slot.slot, dueAt: slot.dueAt }, status);

  const timeline = [
    ...(recentReadings ?? []).map((reading) => {
      const level = readingLevel(reading);
      return {
        id: `r${reading.id}`,
        takenAt: reading.takenAt,
        icon: METRICS[reading.metric].icon,
        tone: METRIC_TONE[reading.metric],
        title: `${formatReadingValue(reading.metric, readingValues(reading), prefs)} ${displayUnit(reading.metric, prefs)}`,
        subtitle: [METRICS[reading.metric].label, level ? LEVEL_LABEL[level] : null, reading.note]
          .filter(Boolean)
          .join(' · '),
        onPress: () => router.push(`/metric/${reading.metric}`),
      };
    }),
    ...(recentSymptoms ?? []).map((log) => ({
      id: `s${log.id}`,
      takenAt: log.takenAt,
      icon: getSymptom(log.symptom).icon,
      tone: symptomTone(log.symptom),
      title: getSymptom(log.symptom).label,
      subtitle: [severityLabel(log.symptom, log.severity), log.note].filter(Boolean).join(' · '),
      onPress: () => router.push('/symptoms'),
    })),
  ]
    .sort((a, b) => b.takenAt - a.takenAt)
    .slice(0, 5);

  return (
    <Screen tab glow="pink">
      <Stack.Screen
        options={{
          headerRight: () => (
            <AvatarButton name={profile?.name ?? 'Me'} onPress={() => router.push('/settings')} />
          ),
        }}
      />

      <TodayRings
        greeting={firstName ? `${greeting(now)}, ${firstName}` : greeting(now)}
        date={dateLabel}
        readings={{ logged: loggedToday, tracked: tracked.length }}
        doses={doses.total > 0 ? { taken: doses.taken, total: doses.total } : null}
        streak={streak}
      />

      {upNextDose ? (
        <NextUpCard
          tone={FEATURE_TONE.medications}
          icon="pill"
          eyebrow={upNextDose.dueAt <= now ? 'Dose due now' : 'Next dose'}
          time={formatTime(upNextDose.dueAt)}
          title={upNextDose.medication.name}
          detail={upNextDose.medication.dose ?? 'Scheduled dose'}
          onPress={() => router.push('/medications')}
          action={
            upNextDose.dueAt <= now
              ? {
                  label: 'Mark as Taken',
                  onPress: () => {
                    haptics.success();
                    markDose(upNextDose, 'taken');
                  },
                }
              : undefined
          }
        />
      ) : upNextReminder ? (
        <NextUpCard
          tone={FEATURE_TONE.reminders}
          icon="bell"
          eyebrow="Next reminder"
          time={`${relativeDay(upNextReminder.at)}, ${formatTime(upNextReminder.at)}`}
          title={upNextReminder.reminder.label}
          detail="Tap the notification to log in one step"
          onPress={() => router.push('/reminders')}
        />
      ) : null}

      <Section title="Log" variant="large">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={styles.quickRow}>
          {tracked.map((metric) => (
            <QuickLogTile
              key={metric}
              label={METRICS[metric].label}
              icon={METRICS[metric].icon}
              tone={METRIC_TONE[metric]}
              onPress={() => router.push(`/log/${metric}`)}
            />
          ))}
          <QuickLogTile
            label="Symptom"
            icon="note"
            tone={FEATURE_TONE.symptoms}
            onPress={() => router.push('/log/symptom')}
          />
        </ScrollView>
      </Section>

      {latest !== undefined ? (
        <Section
          title="Your Numbers"
          variant="large"
          action={{ label: 'Edit', onPress: () => router.push('/settings') }}>
          <View style={styles.cards}>
            {tracked.map((metric) => (
              <MetricCard
                key={metric}
                metric={metric}
                latest={latest[metric]}
                history={(history ?? []).filter((reading) => reading.metric === metric)}
                prefs={prefs}
                onPress={() => router.push(`/metric/${metric}`)}
                onLog={() => router.push(`/log/${metric}`)}
              />
            ))}
          </View>
        </Section>
      ) : null}

      {doses.total > 0 ? (
        <Section
          title="Medicines"
          variant="large"
          action={{ label: 'Show All', onPress: () => router.push('/medications') }}
          footer={`${doses.taken} of ${doses.total} taken${doses.due > 0 ? ` · ${doses.due} due now` : ''}`}>
          <ListGroup inset="none">
            {(slots ?? []).map((slot) => (
              <DoseRow
                key={`${slot.medication.id}-${slot.dueAt}`}
                slot={slot}
                onTaken={() => markDose(slot, 'taken')}
                onSkipped={() => markDose(slot, 'skipped')}
                onUndo={() => void clearDoseStatus(db, { medicationId: slot.medication.id, dueAt: slot.dueAt })}
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      {timeline.length > 0 ? (
        <Section title="Recent" variant="large">
          <ListGroup>
            {timeline.map((entry) => (
              <ListRow
                key={entry.id}
                icon={entry.icon}
                tone={entry.tone}
                title={entry.title}
                subtitle={entry.subtitle}
                value={relativeTime(entry.takenAt, now)}
                onPress={entry.onPress}
              />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      <Disclaimer />
    </Screen>
  );
}

function NextUpCard({
  tone,
  icon,
  eyebrow,
  time,
  title,
  detail,
  onPress,
  action,
}: {
  tone: Tone;
  icon: 'pill' | 'bell';
  eyebrow: string;
  time: string;
  title: string;
  detail: string;
  onPress: () => void;
  action?: { label: string; onPress: () => void };
}) {
  const accent = useTone(tone);
  return (
    <Card onPress={onPress} glow={tone} accessibilityLabel={`${eyebrow}: ${title}, ${time}`}>
      <View style={styles.nextHeader}>
        <Icon name={icon} size={16} color={accent} weight="semibold" />
        <ThemedText type="subheadline" weight="600" color={accent} style={styles.flex}>
          {eyebrow}
        </ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary">
          {time}
        </ThemedText>
      </View>
      <View style={styles.nextBody}>
        <ThemedText type="title3" weight="700" numberOfLines={2}>
          {title}
        </ThemedText>
        <ThemedText type="subheadline" themeColor="textSecondary" numberOfLines={2}>
          {detail}
        </ThemedText>
      </View>
      {action ? <Button label={action.label} icon="check" tone={tone} onPress={action.onPress} full /> : null}
    </Card>
  );
}

function AvatarButton({ name, onPress }: { name: string; onPress: () => void }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'Me';
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Profile and settings"
      scaleTo={0.9}
      style={[
        styles.avatar,
        { backgroundColor: Swatches.gray.to, experimental_backgroundImage: toneGradient('gray', 180) },
      ]}>
      <ThemedText type="footnote" weight="700" color="#FFFFFF">
        {initials}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -Spacing.three, overflow: 'visible' },
  quickRow: { gap: Spacing.twoHalf, paddingHorizontal: Spacing.three, paddingBottom: Spacing.three, paddingTop: Spacing.one },
  cards: { gap: Spacing.twoHalf },
  nextHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.oneHalf },
  nextBody: { gap: 2 },
  flex: { flex: 1 },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
