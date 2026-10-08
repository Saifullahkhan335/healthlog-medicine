import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Spacing, Swatches, toneGradient } from '@/constants/theme';
import { useMedications } from '@/data/medications';
import { usePrepItems } from '@/data/prep';
import { useProfile } from '@/data/profile';
import { useReminders } from '@/data/reminders';
import { useRecentSymptomLogs } from '@/data/symptom-logs';
import { useTheme } from '@/hooks/use-theme';
import { conditionLabel } from '@/lib/conditions';
import { NOTIFICATIONS_SUPPORTED } from '@/lib/notifications';
import { FEATURE_TONE } from '@/lib/tones';

export default function BrowseScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { data: profile } = useProfile();
  const { data: reminders } = useReminders();
  const { data: symptoms } = useRecentSymptomLogs(1);
  const { data: prep } = usePrepItems();
  const { data: medications } = useMedications();

  const activeReminders = (reminders ?? []).filter((reminder) => reminder.enabled).length;
  const openQuestions = (prep ?? []).filter((item) => !item.done).length;
  const name = profile?.name ?? 'Me';
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'Me';
  const conditions = (profile?.conditions ?? []).map(conditionLabel);

  return (
    <Screen tab>
      <Card
        onPress={() => router.push('/settings')}
        accessibilityLabel={`${name}. Profile, units and data`}
        style={styles.profile}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: Swatches.teal.to, experimental_backgroundImage: toneGradient('teal', 180) },
          ]}>
          <ThemedText type="title2" color="#FFFFFF">
            {initials}
          </ThemedText>
        </View>
        <View style={styles.flex}>
          <ThemedText type="title3" weight="700" numberOfLines={1}>
            {name}
          </ThemedText>
          <ThemedText type="subheadline" themeColor="textSecondary" numberOfLines={2}>
            {conditions.length ? conditions.join(', ') : 'Profile, units, app lock and data'}
          </ThemedText>
        </View>
        <Icon name="chevron" size={14} color={theme.textTertiary} weight="semibold" />
      </Card>

      <Section title="Track">
        <ListGroup>
          <ListRow
            icon="note"
            tone={FEATURE_TONE.symptoms}
            title="Symptoms"
            subtitle={symptoms && symptoms.length > 0 ? 'Review how you have been feeling' : 'Nothing logged yet'}
            onPress={() => router.push('/symptoms')}
          />
          <ListRow
            icon="bell"
            tone={FEATURE_TONE.reminders}
            title="Reminders"
            value={NOTIFICATIONS_SUPPORTED ? `${activeReminders} on` : undefined}
            subtitle={NOTIFICATIONS_SUPPORTED ? undefined : 'Not available in the browser'}
            onPress={() => router.push('/reminders')}
          />
          <ListRow
            icon="pill"
            tone={FEATURE_TONE.medications}
            title="Medications"
            value={`${(medications ?? []).length}`}
            onPress={() => router.push('/medications')}
          />
        </ListGroup>
      </Section>

      <Section title="Prepare">
        <ListGroup>
          <ListRow
            icon="stethoscope"
            tone={FEATURE_TONE.prep}
            title="Appointment Prep"
            subtitle={
              openQuestions > 0
                ? `${openQuestions} question${openQuestions === 1 ? '' : 's'} to ask`
                : 'Your last 30 days and a question list'
            }
            onPress={() => router.push('/appointment-prep')}
          />
          <ListRow
            icon="book"
            tone={FEATURE_TONE.learn}
            title="Learn"
            subtitle="What each measure means, in plain language"
            onPress={() => router.push('/learn')}
          />
        </ListGroup>
      </Section>

      <Section title="App" footer="HealthLog keeps everything on this device. No account, no sign-in, nothing uploaded.">
        <ListGroup>
          <ListRow
            icon="gear"
            tone={FEATURE_TONE.settings}
            title="Settings"
            subtitle="Units, text size, app lock, backup"
            onPress={() => router.push('/settings')}
          />
          <ListRow
            icon="hand"
            tone={FEATURE_TONE.privacy}
            title="Privacy"
            subtitle="What is stored and what never leaves"
            onPress={() => router.push('/learn/privacy')}
          />
        </ListGroup>
      </Section>

      <Disclaimer variant="long" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: Spacing.twoHalf + 2 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1, gap: 2 },
});
