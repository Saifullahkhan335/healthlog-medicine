import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Chip } from '@/components/ui/chip';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup } from '@/components/ui/list-row';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { TextField } from '@/components/ui/text-field';
import { WhenField } from '@/components/ui/when-field';
import { Spacing, Swatches, toneGradient } from '@/constants/theme';
import { insertSymptomLog, useFrequentSymptoms } from '@/data/symptom-logs';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { haptics } from '@/lib/haptics';
import { getSymptom, severityColor, severityLabel, SYMPTOMS, type SymptomDef } from '@/lib/symptoms';
import { FEATURE_TONE, symptomTone } from '@/lib/tones';

export default function LogSymptomScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useSQLiteContext();
  const { data: frequent } = useFrequentSymptoms(4);

  const [symptom, setSymptom] = useState<string | null>(null);
  const [severity, setSeverity] = useState(3);
  const [takenAt, setTakenAt] = useState(() => Date.now());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const def = symptom ? getSymptom(symptom) : null;
  const tone = symptom ? symptomTone(symptom) : FEATURE_TONE.symptoms;

  const save = async () => {
    if (!symptom) {
      setError('Pick what you are feeling first.');
      haptics.warning();
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await insertSymptomLog(db, { symptom, severity, note, takenAt });
      haptics.success();
      router.back();
    } catch (saveError) {
      console.warn('[HealthLog] could not save symptom', saveError);
      setError('Something went wrong saving that. Please try again.');
      setSaving(false);
    }
  };

  const suggestions = (frequent ?? []).filter((key) => key !== 'other');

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
            label={saving ? 'Saving…' : 'Save Symptom'}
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
        <IconTile icon={def?.icon ?? 'note'} tone={tone} size={64} shape="circle" />
        <ThemedText type="title2" style={styles.centered}>
          {def ? def.label : 'How are you feeling?'}
        </ThemedText>
        <ThemedText type="subheadline" themeColor="textSecondary" style={styles.centered}>
          Symptoms beside your numbers turn a list of readings into a story your doctor can follow.
        </ThemedText>
      </View>

      {suggestions.length > 0 ? (
        <Section title="You log these most">
          <View style={styles.chips}>
            {suggestions.map((key) => (
              <Chip
                key={key}
                label={getSymptom(key).label}
                icon={getSymptom(key).icon}
                tone={symptomTone(key)}
                selected={symptom === key}
                onPress={() => setSymptom(key)}
              />
            ))}
          </View>
        </Section>
      ) : null}

      <Section title="What is it?">
        <View style={styles.grid}>
          {SYMPTOMS.map((option) => (
            <SymptomTile
              key={option.key}
              def={option}
              selected={symptom === option.key}
              onPress={() => {
                haptics.selection();
                setSymptom(option.key);
              }}
            />
          ))}
        </View>
      </Section>

      {def ? (
        <Section title={def.higherIsBetter ? 'How was it?' : 'How bad is it?'}>
          <Card style={styles.scaleCard}>
            <View style={styles.scale}>
              {[1, 2, 3, 4, 5].map((level) => {
                const selected = severity === level;
                const color = theme[severityColor(def.key, level)];
                return (
                  <PressableScale
                    key={level}
                    onPress={() => {
                      haptics.selection();
                      setSeverity(level);
                    }}
                    scaleTo={0.9}
                    accessibilityRole="button"
                    accessibilityLabel={`${level} of 5, ${severityLabel(def.key, level)}`}
                    accessibilityState={{ selected }}
                    style={[
                      styles.scaleButton,
                      { backgroundColor: selected ? color : theme.fill },
                      selected && { boxShadow: `0 6px 14px ${color}55` },
                    ]}>
                    <ThemedText type="title3" weight="700" color={selected ? '#FFFFFF' : theme.textSecondary} style={styles.rounded}>
                      {level}
                    </ThemedText>
                  </PressableScale>
                );
              })}
            </View>
            <View style={styles.scaleEnds}>
              <ThemedText type="caption" themeColor="textSecondary">
                {severityLabel(def.key, 1)}
              </ThemedText>
              <ThemedText type="caption" themeColor="textSecondary">
                {severityLabel(def.key, 5)}
              </ThemedText>
            </View>
            <ThemedText type="headline" style={styles.centered} color={theme[severityColor(def.key, severity)]}>
              {severityLabel(def.key, severity)}
            </ThemedText>
          </Card>
        </Section>
      ) : null}

      <ListGroup inset="text">
        <WhenField value={takenAt} onChange={setTakenAt} label="Started" />
      </ListGroup>

      <TextField
        label="Note"
        value={note}
        onChangeText={setNote}
        placeholder={def?.key === 'other' ? 'Describe what you are feeling' : 'Where, how long, what helped…'}
        multiline
      />

      {def?.urgent ? (
        <Disclaimer
          urgent
          text="Chest pain and breathlessness can be serious. If this is new, severe, or getting worse, contact emergency services or your doctor now — do not wait for your next appointment."
        />
      ) : (
        <Disclaimer />
      )}
    </Screen>
  );
}

function SymptomTile({ def, selected, onPress }: { def: SymptomDef; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const scheme = useScheme();
  const tone = symptomTone(def.key);

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityLabel={def.label}
      accessibilityState={{ selected }}
      style={[
        styles.tile,
        selected
          ? {
              backgroundColor: Swatches[tone].to,
              experimental_backgroundImage: toneGradient(tone),
              boxShadow: `0 6px 16px ${Swatches[tone].to}55`,
            }
          : {
              backgroundColor: theme.card,
              boxShadow: scheme === 'light' ? '0 1px 2px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.04)' : undefined,
            },
      ]}>
      {selected ? (
        <View style={styles.tileGlyph}>
          <Icon name={def.icon} size={20} color="#FFFFFF" weight="semibold" />
        </View>
      ) : (
        <IconTile icon={def.icon} tone={tone} size={36} shape="circle" />
      )}
      <ThemedText
        type="footnote"
        weight="600"
        color={selected ? '#FFFFFF' : theme.text}
        numberOfLines={2}
        style={styles.centered}>
        {def.label}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.oneHalf, paddingTop: Spacing.two },
  centered: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 96,
    borderRadius: 20,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.oneHalf,
    padding: Spacing.two,
  },
  tileGlyph: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  scaleCard: { gap: Spacing.twoHalf },
  scale: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'space-between' },
  scaleButton: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 58,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between' },
  rounded: { fontVariant: ['tabular-nums'] },
});
