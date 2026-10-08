import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { DISCLAIMER_LONG } from '@/components/ui/disclaimer';
import { Icon, type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Section } from '@/components/ui/section';
import { Segmented, type SegmentedOption } from '@/components/ui/segmented';
import { SwitchRow } from '@/components/ui/switch-row';
import { TextField } from '@/components/ui/text-field';
import { TimeField } from '@/components/ui/time-field';
import { MaxContentWidth, Spacing, Swatches, toneGradient, withAlpha, type Tone } from '@/constants/theme';
import { saveProfile } from '@/data/profile';
import { insertReminder } from '@/data/reminders';
import { useScheme, useTheme, useTone } from '@/hooks/use-theme';
import { haptics } from '@/lib/haptics';
import { CONDITIONS, suggestedMetrics } from '@/lib/conditions';
import { METRIC_ORDER, METRICS, type MetricKey, type UnitPrefs } from '@/lib/metrics';
import { requestNotificationPermission, NOTIFICATIONS_SUPPORTED } from '@/lib/notifications';
import { useSettings } from '@/lib/settings';
import { FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

const STEPS = ['welcome', 'about', 'track', 'reminders', 'privacy'] as const;
type Step = (typeof STEPS)[number];

/**
 * First-run setup. The goal is a dashboard that already fits the person: pick the
 * conditions, and the metrics, units and first reminder follow from them.
 */
export function OnboardingFlow() {
  const theme = useTheme();
  const scheme = useScheme();
  const insets = useSafeAreaInsets();
  const db = useSQLiteContext();
  const { settings, update } = useSettings();

  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [conditions, setConditions] = useState<string[]>([]);
  const [tracked, setTracked] = useState<MetricKey[]>(['bp']);
  const [units, setUnits] = useState<UnitPrefs>(settings.units);
  const [reminderOn, setReminderOn] = useState(true);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [saving, setSaving] = useState(false);

  const stepIndex = STEPS.indexOf(step);

  const toggleCondition = (key: string) => {
    setConditions((current) => {
      const next = current.includes(key) ? current.filter((c) => c !== key) : [...current, key];
      // Keep the tracked metrics in step with the conditions while the user is
      // still choosing; they can override on the next screen.
      setTracked(suggestedMetrics(next));
      return next;
    });
  };

  const toggleMetric = (key: MetricKey) => {
    setTracked((current) => {
      const next = current.includes(key) ? current.filter((m) => m !== key) : [...current, key];
      return next.length > 0 ? next : current;
    });
  };

  const finish = async () => {
    setSaving(true);
    try {
      await saveProfile(db, {
        name: name.trim() || 'Me',
        conditions,
        tracked,
      });

      if (reminderOn && NOTIFICATIONS_SUPPORTED) {
        const granted = await requestNotificationPermission();
        const primary = tracked[0];
        if (granted && primary) {
          await insertReminder(db, {
            kind: 'metric',
            target: primary,
            label: `Log your ${METRICS[primary].label.toLowerCase()}`,
            time: reminderTime,
            days: [0, 1, 2, 3, 4, 5, 6],
            enabled: true,
          });
        }
      }

      haptics.success();
      update({ onboarded: true, units, notificationsRequested: true });
    } catch (error) {
      console.warn('[HealthLog] onboarding could not complete', error);
      setSaving(false);
    }
  };

  const next = () => {
    const index = STEPS.indexOf(step);
    if (index < STEPS.length - 1) {
      haptics.light();
      setStep(STEPS[index + 1]);
    }
  };
  const back = () => {
    const index = STEPS.indexOf(step);
    if (index > 0) setStep(STEPS[index - 1]);
  };

  const showsGlucoseUnits = tracked.includes('glucose');
  const showsWeightUnits = tracked.includes('weight');
  const showsTempUnits = tracked.includes('temp');

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.background,
          experimental_backgroundImage: `linear-gradient(180deg, ${withAlpha(Swatches.pink[scheme], scheme === 'dark' ? 0.28 : 0.18)} 0%, ${withAlpha(Swatches.pink[scheme], 0)} 42%)`,
          paddingTop: insets.top + Spacing.two,
        },
      ]}>
      <View style={styles.progress} accessibilityLabel={`Step ${stepIndex + 1} of ${STEPS.length}`}>
        {STEPS.map((key, index) => (
          <View
            key={key}
            style={[
              styles.dot,
              {
                backgroundColor: index <= stepIndex ? theme.tint : theme.fillStrong,
                width: index === stepIndex ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets>
        {step === 'welcome' ? (
          <View style={styles.stepBody}>
            <View style={styles.hero}>
              <View
                style={[
                  styles.appIcon,
                  {
                    backgroundColor: Swatches.pink.to,
                    experimental_backgroundImage: toneGradient('pink'),
                    boxShadow: `0 16px 36px ${withAlpha(Swatches.pink.to, 0.4)}`,
                  },
                ]}>
                <Icon name="heart" size={52} color="#FFFFFF" weight="semibold" />
              </View>
              <ThemedText type="largeTitle" style={styles.centered}>
                Welcome to HealthLog
              </ThemedText>
              <ThemedText type="body" themeColor="textSecondary" style={styles.centered}>
                Your readings, symptoms and medicines in one place — and a clean summary for your next
                appointment.
              </ThemedText>
            </View>

            <View style={styles.features}>
              <Feature icon="plus" tone="pink" title="Log in seconds" body="One tap from Today, with your last value ready to nudge." />
              <Feature icon="chart" tone="blue" title="See the pattern" body="Charts with your target ranges shaded behind them." />
              <Feature icon="pill" tone={FEATURE_TONE.medications} title="Never miss a dose" body="Gentle reminders and a tick for every dose." />
              <Feature icon="document" tone="green" title="Share it properly" body="A PDF your doctor can read at a glance." />
            </View>
          </View>
        ) : null}

        {step === 'about' ? (
          <View style={styles.stepBody}>
            <StepHeader icon="person" tone="teal" title="Who are we logging for?" body="This only appears on your own reports. You can change it later." />

            <TextField
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Me"
              autoCapitalize="words"
              returnKeyType="done"
            />

            <Section title="What are you keeping an eye on?" footer="Pick any that apply — this sets up your dashboard.">
              <View style={styles.chips}>
                {CONDITIONS.map((condition) => (
                  <Chip
                    key={condition.key}
                    label={condition.label}
                    selected={conditions.includes(condition.key)}
                    onPress={() => toggleCondition(condition.key)}
                  />
                ))}
              </View>
            </Section>
          </View>
        ) : null}

        {step === 'track' ? (
          <View style={styles.stepBody}>
            <StepHeader icon="grid" tone="purple" title="What should we track?" body="Each one gets a quick-log tile and a card on Today. Change them any time." />

            <View style={styles.metricGrid}>
              {METRIC_ORDER.map((key) => (
                <MetricChoice
                  key={key}
                  label={METRICS[key].label}
                  icon={METRICS[key].icon}
                  tone={METRIC_TONE[key]}
                  selected={tracked.includes(key)}
                  onPress={() => toggleMetric(key)}
                />
              ))}
            </View>

            {showsGlucoseUnits || showsWeightUnits || showsTempUnits ? (
              <Section title="Units" footer="Match whatever your meter or scale shows.">
                <ListGroup inset="text">
                  {showsGlucoseUnits ? (
                    <UnitRow
                      label="Blood sugar"
                      options={[
                        { key: 'mg/dL', label: 'mg/dL' },
                        { key: 'mmol/L', label: 'mmol/L' },
                      ]}
                      value={units.glucose}
                      onChange={(value) => setUnits((u) => ({ ...u, glucose: value }))}
                    />
                  ) : null}
                  {showsWeightUnits ? (
                    <UnitRow
                      label="Weight"
                      options={[
                        { key: 'kg', label: 'kg' },
                        { key: 'lb', label: 'lb' },
                      ]}
                      value={units.weight}
                      onChange={(value) => setUnits((u) => ({ ...u, weight: value }))}
                    />
                  ) : null}
                  {showsTempUnits ? (
                    <UnitRow
                      label="Temperature"
                      options={[
                        { key: 'C', label: '°C' },
                        { key: 'F', label: '°F' },
                      ]}
                      value={units.temp}
                      onChange={(value) => setUnits((u) => ({ ...u, temp: value }))}
                    />
                  ) : null}
                </ListGroup>
              </Section>
            ) : null}
          </View>
        ) : null}

        {step === 'reminders' ? (
          <View style={styles.stepBody}>
            <StepHeader
              icon="bell"
              tone={FEATURE_TONE.reminders}
              title="A nudge to log"
              body="Most people log best at a fixed time. One daily reminder is enough to start."
            />

            <ListGroup inset="text">
              <SwitchRow
                label="Daily reminder"
                description={
                  tracked[0] ? `Log my ${METRICS[tracked[0]].label.toLowerCase()}` : 'Remind me to log'
                }
                value={reminderOn && NOTIFICATIONS_SUPPORTED}
                onValueChange={setReminderOn}
                disabled={!NOTIFICATIONS_SUPPORTED}
              />
              {reminderOn && NOTIFICATIONS_SUPPORTED ? (
                <TimeField value={reminderTime} onChange={setReminderTime} label="Time" />
              ) : null}
            </ListGroup>

            {!NOTIFICATIONS_SUPPORTED ? (
              <ThemedText type="footnote" themeColor="textSecondary" style={styles.centered}>
                Reminders need a phone or tablet — they are not available in the browser.
              </ThemedText>
            ) : null}
          </View>
        ) : null}

        {step === 'privacy' ? (
          <View style={styles.stepBody}>
            <StepHeader icon="hand" tone={FEATURE_TONE.privacy} title="Your data stays yours" body="HealthLog has no account and no server. Here is what that means." />

            <ListGroup>
              <ListRow icon="lock" tone="green" title="Stored on this device" subtitle="Nothing is uploaded, ever." />
              <ListRow icon="share" tone="blue" title="Shared only by you" subtitle="Reports leave the device only when you send them." />
              <ListRow icon="trash" tone="red" title="Yours to delete" subtitle="Export or erase everything, any time, from Settings." />
            </ListGroup>

            <ThemedText type="footnote" themeColor="textSecondary" style={styles.legal}>
              {DISCLAIMER_LONG}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.three) }]}>
        {step === 'privacy' ? (
          <Button label={saving ? 'Setting up…' : 'Start Logging'} onPress={finish} size="lg" full loading={saving} />
        ) : (
          <Button label={step === 'welcome' ? 'Get Started' : 'Continue'} onPress={next} size="lg" full />
        )}
        {stepIndex > 0 ? <Button label="Back" onPress={back} variant="plain" /> : null}
      </View>
    </View>
  );
}

function StepHeader({ icon, tone, title, body }: { icon: IconName; tone: Tone; title: string; body: string }) {
  return (
    <View style={styles.hero}>
      <IconTile icon={icon} tone={tone} size={72} />
      <ThemedText type="title1" style={styles.centered}>
        {title}
      </ThemedText>
      <ThemedText type="body" themeColor="textSecondary" style={styles.centered}>
        {body}
      </ThemedText>
    </View>
  );
}

function Feature({ icon, tone, title, body }: { icon: IconName; tone: Tone; title: string; body: string }) {
  const color = useTone(tone);
  return (
    <View style={styles.feature}>
      <View style={styles.featureIcon}>
        <Icon name={icon} size={30} color={color} weight="semibold" />
      </View>
      <View style={styles.flex}>
        <ThemedText type="headline">{title}</ThemedText>
        <ThemedText type="subheadline" themeColor="textSecondary">
          {body}
        </ThemedText>
      </View>
    </View>
  );
}

function MetricChoice({
  label,
  icon,
  tone,
  selected,
  onPress,
}: {
  label: string;
  icon: IconName;
  tone: Tone;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const scheme = useScheme();
  return (
    <PressableScale
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      scaleTo={0.95}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      style={[
        styles.choice,
        {
          backgroundColor: theme.card,
          borderColor: selected ? Swatches[tone][scheme] : 'transparent',
          boxShadow: scheme === 'light' ? '0 1px 2px rgba(0, 0, 0, 0.04), 0 4px 14px rgba(0, 0, 0, 0.05)' : undefined,
        },
      ]}>
      <IconTile icon={icon} tone={tone} size={40} shape="circle" />
      <ThemedText type="subheadline" weight="600" numberOfLines={2} style={styles.flex}>
        {label}
      </ThemedText>
      <View
        style={[
          styles.check,
          selected
            ? { backgroundColor: Swatches[tone].to, borderColor: Swatches[tone].to }
            : { borderColor: theme.separator },
        ]}>
        {selected ? <Icon name="check" size={12} color="#FFFFFF" weight="bold" /> : null}
      </View>
    </PressableScale>
  );
}

function UnitRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.unitRow}>
      <ThemedText type="body" style={styles.flex}>
        {label}
      </ThemedText>
      <View style={styles.unitControl}>
        <Segmented size="sm" options={options} value={value} onChange={onChange} accessibilityLabel={`${label} unit`} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  progress: {
    flexDirection: 'row',
    gap: Spacing.oneHalf,
    justifyContent: 'center',
    paddingBottom: Spacing.three,
  },
  dot: { height: 8, borderRadius: 4 },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.five,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  stepBody: { gap: Spacing.four },
  hero: { alignItems: 'center', gap: Spacing.twoHalf, paddingTop: Spacing.three, paddingHorizontal: Spacing.two },
  appIcon: {
    width: 108,
    height: 108,
    borderRadius: 26,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  centered: { textAlign: 'center' },
  features: { gap: Spacing.four, paddingHorizontal: Spacing.two },
  feature: { flexDirection: 'row', gap: Spacing.three, alignItems: 'center' },
  featureIcon: { width: 40, alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.twoHalf },
  choice: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    padding: Spacing.twoHalf,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 2,
    minHeight: 68,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.oneHalf,
  },
  unitControl: { width: 150 },
  legal: { paddingHorizontal: Spacing.three },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.twoHalf,
    gap: Spacing.one,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
});
