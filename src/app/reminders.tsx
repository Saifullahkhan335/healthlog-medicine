import { Stack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Switch } from 'react-native';

import { HeaderIconButton } from '@/components/navigation/stack-options';
import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { EmptyState } from '@/components/ui/empty-state';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { setReminderEnabled, useReminders, type Reminder } from '@/data/reminders';
import { useTheme } from '@/hooks/use-theme';
import { describeDays, formatTimeOfDay } from '@/lib/datetime';
import { isMetricKey, METRICS } from '@/lib/metrics';
import {
  hasNotificationPermission,
  NOTIFICATIONS_SUPPORTED,
  requestNotificationPermission,
} from '@/lib/notifications';
import { FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

const TONE = FEATURE_TONE.reminders;

function reminderLook(reminder: Reminder) {
  if (reminder.kind === 'metric' && isMetricKey(reminder.target)) {
    return { icon: METRICS[reminder.target].icon, tone: METRIC_TONE[reminder.target] };
  }
  if (reminder.kind === 'symptom') return { icon: 'note' as const, tone: FEATURE_TONE.symptoms };
  return { icon: 'bell' as const, tone: TONE };
}

export default function RemindersScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useSQLiteContext();
  const { data: reminders } = useReminders();
  const [permitted, setPermitted] = useState<boolean | null>(null);

  useEffect(() => {
    void hasNotificationPermission().then(setPermitted);
  }, []);

  const list = reminders ?? [];
  const addReminder = () => router.push('/reminder/edit');

  return (
    <Screen glow={TONE}>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderIconButton icon="plus" label="Add a reminder" onPress={addReminder} />,
        }}
      />

      {!NOTIFICATIONS_SUPPORTED ? (
        <Disclaimer text="Reminders need a phone or tablet. Open HealthLog on your device to set them up." />
      ) : permitted === false ? (
        <Card glow={TONE}>
          <IconTile icon="bell" tone={TONE} size={44} />
          <ThemedText type="headline">Notifications are off</ThemedText>
          <ThemedText type="subheadline" themeColor="textSecondary">
            Reminders are saved, but nothing will appear until you allow notifications.
          </ThemedText>
          <Button
            label="Allow Notifications"
            onPress={() => void requestNotificationPermission().then(setPermitted)}
            tone={TONE}
            icon="bell"
          />
        </Card>
      ) : null}

      {reminders === undefined ? null : list.length === 0 ? (
        <Card>
          <EmptyState
            icon="bell"
            tone={TONE}
            title="No reminders yet"
            body="A fixed time is the single biggest thing that makes logging stick. Start with one."
            actionLabel="Add Reminder"
            onAction={addReminder}
          />
        </Card>
      ) : (
        <Section title="Your Reminders" variant="large" footer="Tap a reminder to change its time or days.">
          <ListGroup>
            {list.map((reminder) => {
              const look = reminderLook(reminder);
              return (
                <ListRow
                  key={reminder.id}
                  icon={look.icon}
                  tone={reminder.enabled ? look.tone : 'gray'}
                  title={reminder.label}
                  subtitle={`${formatTimeOfDay(reminder.time)} · ${describeDays(reminder.days)}`}
                  onPress={() => router.push(`/reminder/edit?id=${reminder.id}`)}
                  showChevron={false}
                  right={
                    <Switch
                      value={reminder.enabled}
                      onValueChange={(value) => void setReminderEnabled(db, reminder.id, value)}
                      accessibilityLabel={`${reminder.label} reminder`}
                      trackColor={{ true: theme.switchOn, false: theme.fillStrong }}
                    />
                  }
                />
              );
            })}
            <ListRow icon="plus" title="Add Reminder" tinted onPress={addReminder} />
          </ListGroup>
        </Section>
      )}

      <Disclaimer text="Reminders are scheduled by your device. They keep working with no internet connection, and nothing about them is sent anywhere." />
    </Screen>
  );
}
