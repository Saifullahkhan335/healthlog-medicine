import { StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { RangeBadge } from '@/components/ui/range-badge';
import { ThemedText } from '@/components/themed-text';
import { Fonts, HitSize, Spacing, withAlpha, type Tone } from '@/constants/theme';
import { useScheme, useTheme, useTone } from '@/hooks/use-theme';
import { haptics } from '@/lib/haptics';
import type { RangeLevel } from '@/lib/metrics';
import { useTextScale } from '@/lib/settings';

export type StepperFieldProps = {
  label: string;
  value: string;
  onChangeValue: (value: string) => void;
  unit?: string;
  step: number;
  decimals: number;
  optional?: boolean;
  /** Live range feedback for the number currently typed. */
  level?: RangeLevel | null;
  hint?: string;
  autoFocus?: boolean;
  tone?: Tone;
};

function round(value: number, decimals: number): string {
  return value.toFixed(decimals).replace(/\.0+$/, decimals > 0 ? '.0' : '');
}

/**
 * The main number input. A keyboard is always available, but the ± buttons let
 * someone correct a value one step at a time without precise typing — which
 * matters a lot for shaky hands and small screens.
 */
export function StepperField({
  label,
  value,
  onChangeValue,
  unit,
  step,
  decimals,
  optional = false,
  level,
  hint,
  autoFocus = false,
  tone = 'teal',
}: StepperFieldProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const accent = useTone(tone);
  const scale = useTextScale();

  const nudge = (direction: 1 | -1) => {
    const current = Number.parseFloat(value.replace(',', '.'));
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, base + direction * step);
    haptics.selection();
    onChangeValue(round(next, decimals));
  };

  const stepButton = (direction: 1 | -1) => (
    <PressableScale
      onPress={() => nudge(direction)}
      accessibilityRole="button"
      accessibilityLabel={`${direction > 0 ? 'Increase' : 'Decrease'} ${label}`}
      scaleTo={0.9}
      style={[styles.stepButton, { backgroundColor: withAlpha(accent, scheme === 'dark' ? 0.22 : 0.12) }]}>
      <Icon name={direction > 0 ? 'plus' : 'minus'} size={20} color={accent} weight="bold" />
    </PressableScale>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.labelRow}>
        <ThemedText type="subheadline" weight="600" themeColor="textSecondary" style={styles.label}>
          {label}
          {optional ? (
            <ThemedText type="subheadline" themeColor="textTertiary">
              {'  '}optional
            </ThemedText>
          ) : null}
        </ThemedText>
        {level ? <RangeBadge level={level} /> : null}
      </View>

      <View style={styles.row}>
        {stepButton(-1)}

        <View style={styles.inputWrap}>
          <TextInput
            value={value}
            onChangeText={onChangeValue}
            keyboardType="decimal-pad"
            inputMode="decimal"
            placeholder="—"
            placeholderTextColor={theme.textTertiary}
            selectionColor={accent}
            selectTextOnFocus
            autoFocus={autoFocus}
            accessibilityLabel={unit ? `${label}, in ${unit}` : label}
            style={[styles.input, { color: theme.text, fontSize: 46 * scale }]}
          />
          {unit ? (
            <ThemedText type="subheadline" weight="600" themeColor="textSecondary">
              {unit}
            </ThemedText>
          ) : null}
        </View>

        {stepButton(1)}
      </View>

      {hint ? (
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.hint}>
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.two },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  stepButton: {
    width: HitSize,
    height: HitSize,
    borderRadius: HitSize / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: Spacing.oneHalf,
  },
  input: {
    fontFamily: Fonts.rounded,
    fontWeight: '700',
    textAlign: 'center',
    minWidth: 96,
    paddingVertical: Spacing.one,
    fontVariant: ['tabular-nums'],
  },
  hint: { textAlign: 'center' },
});
