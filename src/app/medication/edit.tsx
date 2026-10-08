import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DayPicker } from '@/components/ui/day-picker';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { SwitchRow } from '@/components/ui/switch-row';
import { TextField } from '@/components/ui/text-field';
import { TimeField } from '@/components/ui/time-field';
import { Spacing } from '@/constants/theme';
import {
  deleteMedication,
  getMedication,
  insertMedication,
  updateMedication,
} from '@/data/medications';
import { cancelMedicationNotifications, syncMedicationNotifications } from '@/data/med-reminders';
import { useTheme } from '@/hooks/use-theme';
import { confirm } from '@/lib/confirm';
import { describeDays } from '@/lib/datetime';
import { haptics } from '@/lib/haptics';
import { NOTIFICATIONS_SUPPORTED } from '@/lib/notifications';
import { FEATURE_TONE } from '@/lib/tones';

const TONE = FEATURE_TONE.medications;

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export default function MedicationEditScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? Number.parseInt(params.id, 10) : null;
  const editing = id !== null && Number.isFinite(id);

  const theme = useTheme();
  const router = useRouter();
  const db = useSQLiteContext();

  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [purpose, setPurpose] = useState('');
  const [times, setTimes] = useState<string[]>(['08:00']);
  const [days, setDays] = useState<number[]>(EVERY_DAY);
  const [remindersEnabled, setRemindersEnabled] = useState(NOTIFICATIONS_SUPPORTED);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing || id === null) return;
    let cancelled = false;
    void (async () => {
      const medication = await getMedication(db, id);
      if (!medication || cancelled) return;
      setName(medication.name);
      setDose(medication.dose ?? '');
      setPurpose(medication.purpose ?? '');
      setTimes(medication.times.length ? medication.times : ['08:00']);
      setDays(medication.days);
      setRemindersEnabled(medication.remindersEnabled);
    })();
    return () => {
      cancelled = true;
    };
  }, [db, editing, id]);

  const setTimeAt = (index: number, value: string) =>
    setTimes((current) => current.map((time, i) => (i === index ? value : time)));

  const addTime = () =>
    setTimes((current) => {
      const suggestions = ['08:00', '13:00', '20:00', '22:00', '12:00'];
      const next = suggestions.find((time) => !current.includes(time)) ?? '12:00';
      return [...current, next].sort();
    });

  const removeTime = (index: number) =>
    setTimes((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : current));

  const save = async () => {
    if (!name.trim()) {
      setError('Give the medication a name.');
      haptics.warning();
      return;
    }
    const unique = [...new Set(times)].sort();
    if (unique.length === 0) {
      setError('Add at least one time of day.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const input = {
        name,
        dose,
        purpose,
        times: unique,
        days,
        remindersEnabled: remindersEnabled && NOTIFICATIONS_SUPPORTED,
      };
      const savedId = editing && id !== null ? (await updateMedication(db, id, input), id) : await insertMedication(db, input);
      await syncMedicationNotifications(db, savedId);
      haptics.success();
      router.back();
    } catch (saveError) {
      console.warn('[HealthLog] could not save medication', saveError);
      setError('Something went wrong saving that. Please try again.');
      setSaving(false);
    }
  };

  const remove = async () => {
    if (id === null) return;
    const ok = await confirm({
      title: `Delete ${name || 'this medication'}?`,
      message: 'Its reminders stop and the dose history is removed.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    await cancelMedicationNotifications(db, id);
    await deleteMedication(db, id);
    router.back();
  };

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
            label={saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Medication'}
            onPress={save}
            size="lg"
            tone={TONE}
            full
            loading={saving}
            icon="check"
          />
        </>
      }>
      <Stack.Screen options={{ title: editing ? 'Edit Medication' : 'New Medication' }} />

      <View style={styles.hero}>
        <IconTile icon="pill" tone={TONE} size={64} shape="circle" />
        <ThemedText type="title2" numberOfLines={2} style={styles.centered}>
          {name.trim() || (editing ? 'Medication' : 'New Medication')}
        </ThemedText>
        {dose.trim() ? (
          <ThemedText type="subheadline" themeColor="textSecondary" style={styles.centered}>
            {dose}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.fields}>
        <TextField
          label="Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Amlodipine"
          autoCapitalize="sentences"
        />
        <TextField label="Dose" value={dose} onChangeText={setDose} placeholder="e.g. 5 mg, one tablet" />
        <TextField
          label="What it is for"
          value={purpose}
          onChangeText={setPurpose}
          placeholder="e.g. blood pressure"
          hint="Appears on your report so a clinician sees why you take it."
        />
      </View>

      <Section title="Times of day" footer="One entry per dose.">
        <ListGroup inset="text">
          {times.map((time, index) => (
            <View key={`${time}-${index}`} style={[styles.timeRow, times.length > 1 && styles.timeRowEditable]}>
              {times.length > 1 ? (
                <Pressable
                  onPress={() => removeTime(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove dose ${index + 1}`}
                  hitSlop={10}
                  style={({ pressed }) => [styles.removeButton, { backgroundColor: theme.high }, pressed && styles.pressed]}>
                  <Icon name="minus" size={12} color="#FFFFFF" weight="heavy" />
                </Pressable>
              ) : null}
              <View style={[styles.timeField, times.length > 1 && styles.timeFieldEditable]}>
                <TimeField value={time} onChange={(value) => setTimeAt(index, value)} label={`Dose ${index + 1}`} />
              </View>
            </View>
          ))}
          <ListRow icon="plus" title="Add Another Time" tinted onPress={addTime} />
        </ListGroup>
      </Section>

      <Section title="Repeat" footer={describeDays(days)}>
        <Card>
          <DayPicker value={days} onChange={setDays} tone={TONE} />
        </Card>
      </Section>

      <ListGroup>
        <SwitchRow
          icon="bell"
          tone={FEATURE_TONE.reminders}
          label="Remind me"
          description={NOTIFICATIONS_SUPPORTED ? 'A notification at each dose time' : 'Reminders need a phone or tablet'}
          value={remindersEnabled && NOTIFICATIONS_SUPPORTED}
          onValueChange={setRemindersEnabled}
          disabled={!NOTIFICATIONS_SUPPORTED}
        />
      </ListGroup>

      {editing ? (
        <ListGroup inset="none">
          <ListRow title="Delete Medication" centered destructive onPress={remove} />
        </ListGroup>
      ) : null}

      <Disclaimer text="Dose times and amounts come from you. HealthLog does not verify them or check interactions." />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.oneHalf, paddingTop: Spacing.two },
  centered: { textAlign: 'center' },
  fields: { gap: Spacing.three },
  timeRow: { flexDirection: 'row', alignItems: 'center' },
  timeRowEditable: { paddingLeft: Spacing.three },
  timeField: { flex: 1 },
  timeFieldEditable: { marginLeft: -Spacing.one },
  removeButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
});
