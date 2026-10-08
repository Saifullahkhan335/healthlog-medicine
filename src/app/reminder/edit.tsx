import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { DayPicker } from '@/components/ui/day-picker';
import { Disclaimer } from '@/components/ui/disclaimer';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { SwitchRow } from '@/components/ui/switch-row';
import { TextField } from '@/components/ui/text-field';
import { TimeField } from '@/components/ui/time-field';
import { Spacing } from '@/constants/theme';
import {
  deleteReminder,
  insertReminder,
  listReminders,
  updateReminder,
  type ReminderKind,
} from '@/data/reminders';
import { confirm } from '@/lib/confirm';
import { describeDays } from '@/lib/datetime';
import { haptics } from '@/lib/haptics';
import { isMetricKey, METRIC_ORDER, METRICS, type MetricKey } from '@/lib/metrics';
import { NOTIFICATIONS_SUPPORTED } from '@/lib/notifications';
import { FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

const TONE = FEATURE_TONE.reminders;

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const KINDS: { key: ReminderKind; label: string }[] = [
  { key: 'metric', label: 'Reading' },
  { key: 'symptom', label: 'Symptoms' },
  { key: 'custom', label: 'Other' },
];

function defaultLabel(kind: ReminderKind, target: MetricKey): string {
  if (kind === 'metric') return `Log your ${METRICS[target].label.toLowerCase()}`;
  if (kind === 'symptom') return 'Log how you are feeling';
  return '';
}

export default function ReminderEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number.parseInt(params.id, 10) : null;
  const editing = id !== null && Number.isFinite(id);

  const router = useRouter();
  const db = useSQLiteContext();

  const [kind, setKind] = useState<ReminderKind>('metric');
  const [target, setTarget] = useState<MetricKey>('bp');
  const [label, setLabel] = useState(defaultLabel('metric', 'bp'));
  const [labelEdited, setLabelEdited] = useState(false);
  const [time, setTime] = useState('08:00');
  const [days, setDays] = useState<number[]>(EVERY_DAY);
  const [enabled, setEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing || id === null) return;
    let cancelled = false;
    void (async () => {
      const reminder = (await listReminders(db)).find((item) => item.id === id);
      if (!reminder || cancelled) return;
      setKind(reminder.kind);
      if (isMetricKey(reminder.target)) setTarget(reminder.target);
      setLabel(reminder.label);
      setLabelEdited(true);
      setTime(reminder.time);
      setDays(reminder.days);
      setEnabled(reminder.enabled);
    })();
    return () => {
      cancelled = true;
    };
  }, [db, editing, id]);

  const changeKind = (next: ReminderKind) => {
    setKind(next);
    if (!labelEdited) setLabel(defaultLabel(next, target));
  };

  const changeTarget = (next: MetricKey) => {
    setTarget(next);
    if (!labelEdited) setLabel(defaultLabel('metric', next));
  };

  const save = async () => {
    const trimmed = label.trim();
    if (!trimmed) {
      setError('Give the reminder something to say.');
      haptics.warning();
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const input = {
        kind,
        target: kind === 'metric' ? target : null,
        label: trimmed,
        time,
        days,
        enabled: enabled && NOTIFICATIONS_SUPPORTED,
      };
      if (editing && id !== null) await updateReminder(db, id, input);
      else await insertReminder(db, input);
      haptics.success();
      router.back();
    } catch (saveError) {
      console.warn('[HealthLog] could not save reminder', saveError);
      setError('Something went wrong saving that. Please try again.');
      setSaving(false);
    }
  };

  const remove = async () => {
    if (id === null) return;
    const ok = await confirm({
      title: 'Delete this reminder?',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await deleteReminder(db, id);
    router.back();
  };

  const look =
    kind === 'metric'
      ? { icon: METRICS[target].icon, tone: METRIC_TONE[target] }
      : kind === 'symptom'
        ? { icon: 'note' as const, tone: FEATURE_TONE.symptoms }
        : { icon: 'bell' as const, tone: TONE };

  return (
    <Screen
      footer={
        <>
          {error ? (
            <ThemedText type="footnote" weight="500" themeColor="high" style={styles.centered} accessibilityRole="alert">
              {error}
            </ThemedText>
          ) : null}
          <Button
            label={saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Reminder'}
            onPress={save}
            size="lg"
            tone={TONE}
            full
            loading={saving}
            icon="check"
          />
        </>
      }>
      <Stack.Screen options={{ title: editing ? 'Edit Reminder' : 'New Reminder' }} />

      <View style={styles.hero}>
        <IconTile icon={look.icon} tone={look.tone} size={64} shape="circle" />
        <ThemedText type="title2" numberOfLines={2} style={styles.centered}>
          {label.trim() || 'New Reminder'}
        </ThemedText>
      </View>

      <Section title="Remind me to log">
        <Segmented options={KINDS} value={kind} onChange={changeKind} accessibilityLabel="Reminder type" />
      </Section>

      {kind === 'metric' ? (
        <Section title="Which measure">
          <View style={styles.chips}>
            {METRIC_ORDER.map((metric) => (
              <Chip
                key={metric}
                label={METRICS[metric].label}
                icon={METRICS[metric].icon}
                tone={METRIC_TONE[metric]}
                selected={target === metric}
                onPress={() => changeTarget(metric)}
              />
            ))}
          </View>
        </Section>
      ) : null}

      <TextField
        label="Message"
        value={label}
        onChangeText={(value) => {
          setLabel(value);
          setLabelEdited(true);
        }}
        placeholder="e.g. Check blood pressure before breakfast"
      />

      <ListGroup inset="text">
        <TimeField value={time} onChange={setTime} label="Time" />
      </ListGroup>

      <Section title="Repeat" footer={describeDays(days)}>
        <Card>
          <DayPicker value={days} onChange={setDays} tone={TONE} />
        </Card>
      </Section>

      <ListGroup>
        <SwitchRow
          icon="bell"
          tone={TONE}
          label="Reminder on"
          description={NOTIFICATIONS_SUPPORTED ? undefined : 'Reminders need a phone or tablet'}
          value={enabled && NOTIFICATIONS_SUPPORTED}
          onValueChange={setEnabled}
          disabled={!NOTIFICATIONS_SUPPORTED}
        />
      </ListGroup>

      {editing ? (
        <ListGroup inset="none">
          <ListRow title="Delete Reminder" centered destructive onPress={remove} />
        </ListGroup>
      ) : null}

      <Disclaimer text="Tapping a reminder opens the matching log screen, so recording a reading takes a couple of seconds." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.oneHalf, paddingTop: Spacing.two },
  centered: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
