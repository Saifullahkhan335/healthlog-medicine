import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Fragment, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Disclaimer } from '@/components/ui/disclaimer';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup } from '@/components/ui/list-row';
import { RangeBadge } from '@/components/ui/range-badge';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { StepperField } from '@/components/ui/stepper-field';
import { TextField } from '@/components/ui/text-field';
import { WhenField } from '@/components/ui/when-field';
import { Spacing } from '@/constants/theme';
import { insertReading, latestReadingFor } from '@/data/readings';
import { useTheme } from '@/hooks/use-theme';
import { haptics } from '@/lib/haptics';
import {
  classifyReading,
  decimalsFor,
  describeNormalRange,
  displayBounds,
  fieldUnit,
  fromDisplay,
  isMetricKey,
  levelFromBands,
  bandsFor,
  METRICS,
  stepFor,
  toDisplay,
  type FieldKey,
  type MetricKey,
} from '@/lib/metrics';
import { useUnits } from '@/lib/settings';
import { METRIC_TONE } from '@/lib/tones';

type FieldValues = Partial<Record<FieldKey, string>>;

export default function LogMetricScreen() {
  const params = useLocalSearchParams<{ metric?: string }>();
  const metric: MetricKey = isMetricKey(params.metric) ? params.metric : 'bp';

  const router = useRouter();
  const db = useSQLiteContext();
  const prefs = useUnits();
  const theme = useTheme();

  const def = METRICS[metric];
  const tone = METRIC_TONE[metric];
  const decimals = decimalsFor(metric, prefs);
  const step = stepFor(metric, prefs);

  const [values, setValues] = useState<FieldValues>({});
  const [context, setContext] = useState<string | null>(def.defaultContext ?? null);
  const [takenAt, setTakenAt] = useState(() => Date.now());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Seed from the last reading so a repeat entry is usually a nudge, not a retype.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const previous = await latestReadingFor(db, metric);
      if (cancelled) return;
      const seeded: FieldValues = {};
      for (const field of def.fields) {
        const previousValue =
          field.key === 'v1' ? previous?.v1 : field.key === 'v2' ? previous?.v2 : previous?.v3;
        const source = typeof previousValue === 'number' ? previousValue : field.optional ? null : field.seed;
        seeded[field.key] =
          source === null ? '' : toDisplay(metric, source, prefs).toFixed(decimals);
      }
      setValues(seeded);
      if (previous?.context && def.contexts?.some((option) => option.key === previous.context)) {
        setContext(previous.context);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, metric, def, prefs, decimals]);

  const parsed: Partial<Record<FieldKey, number | null>> = {};
  for (const field of def.fields) {
    const raw = (values[field.key] ?? '').replace(',', '.').trim();
    if (raw === '') {
      parsed[field.key] = null;
      continue;
    }
    const numeric = Number.parseFloat(raw);
    parsed[field.key] = Number.isFinite(numeric) ? fromDisplay(metric, numeric, prefs) : null;
  }

  const overallLevel = classifyReading(metric, parsed, context);

  const save = async () => {
    for (const field of def.fields) {
      const value = parsed[field.key];
      if (value === null || value === undefined) {
        if (field.optional) continue;
        setError(`Enter a value for ${field.label.toLowerCase()}.`);
        haptics.warning();
        return;
      }
      if (value < field.min || value > field.max) {
        const bounds = displayBounds(metric, field, prefs);
        setError(
          `${field.shortLabel} looks off — expected between ${bounds.min.toFixed(decimals)} and ${bounds.max.toFixed(decimals)} ${fieldUnit(metric, field, prefs)}.`
        );
        haptics.warning();
        return;
      }
    }

    if (metric === 'bp' && parsed.v1 !== null && parsed.v2 !== null) {
      if ((parsed.v1 as number) <= (parsed.v2 as number)) {
        setError('The top number should be higher than the bottom number.');
        haptics.warning();
        return;
      }
    }

    setError(null);
    setSaving(true);
    try {
      await insertReading(db, {
        metric,
        v1: parsed.v1 as number,
        v2: parsed.v2 ?? null,
        v3: parsed.v3 ?? null,
        context,
        note,
        takenAt,
      });
      haptics.success();
      router.back();
    } catch (saveError) {
      console.warn('[HealthLog] could not save reading', saveError);
      setError('Something went wrong saving that. Please try again.');
      setSaving(false);
    }
  };

  return (
    <Screen
      footer={
        <>
          {error ? (
            <ThemedText type="footnote" weight="500" themeColor="high" style={styles.error} accessibilityRole="alert">
              {error}
            </ThemedText>
          ) : null}
          <Button
            label={saving ? 'Saving…' : 'Save Reading'}
            onPress={save}
            size="lg"
            tone={tone}
            full
            loading={saving}
            icon="check"
          />
        </>
      }>
      <View style={styles.hero}>
        <IconTile icon={def.icon} tone={tone} size={64} shape="circle" />
        <ThemedText type="title2" style={styles.centered}>
          {def.label}
        </ThemedText>
        <ThemedText type="subheadline" themeColor="textSecondary" style={styles.centered}>
          {def.blurb}
        </ThemedText>
      </View>

      <Card style={styles.fields}>
        {def.fields.map((field, index) => {
          const raw = (values[field.key] ?? '').replace(',', '.').trim();
          const numeric = raw === '' ? null : Number.parseFloat(raw);
          const canonical =
            numeric !== null && Number.isFinite(numeric) ? fromDisplay(metric, numeric, prefs) : null;
          const bands = bandsFor(metric, field.key, context);
          const level = canonical !== null && bands ? levelFromBands(bands, canonical) : null;
          const normal = describeNormalRange(metric, field.key, context, prefs);
          const fieldLabelUnit = fieldUnit(metric, field, prefs);

          return (
            <Fragment key={field.key}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.separator }]} /> : null}
              <StepperField
                label={field.label}
                value={values[field.key] ?? ''}
                onChangeValue={(next) => setValues((current) => ({ ...current, [field.key]: next }))}
                unit={fieldLabelUnit}
                step={step}
                decimals={decimals}
                optional={field.optional}
                level={level}
                tone={tone}
                hint={normal ? `Usual range ${normal} ${fieldLabelUnit}` : undefined}
                autoFocus={index === 0 && process.env.EXPO_OS === 'web'}
              />
            </Fragment>
          );
        })}
      </Card>

      {overallLevel ? (
        <View style={styles.levelRow}>
          <RangeBadge level={overallLevel} size="md" />
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.levelNote}>
            against the general reference range
          </ThemedText>
        </View>
      ) : null}

      {def.contexts ? (
        <Section title={def.contextLabel ?? 'Context'}>
          <View style={styles.chips}>
            {def.contexts.map((option) => (
              <Chip
                key={option.key}
                label={option.label}
                tone={tone}
                selected={context === option.key}
                onPress={() => setContext(context === option.key ? null : option.key)}
              />
            ))}
          </View>
        </Section>
      ) : null}

      <ListGroup inset="text">
        <WhenField value={takenAt} onChange={setTakenAt} />
      </ListGroup>

      <TextField
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder="Salty dinner, felt dizzy, new tablet…"
        multiline
        hint="Context is what makes a number useful months later."
      />

      <Disclaimer />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.oneHalf, paddingTop: Spacing.two },
  centered: { textAlign: 'center' },
  fields: { gap: Spacing.three, paddingVertical: Spacing.threeHalf },
  divider: { height: StyleSheet.hairlineWidth },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.one },
  levelNote: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  error: { textAlign: 'center' },
});
