import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Swatches, type Tone } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { WEEKDAY_LABELS } from '@/lib/datetime';
import { haptics } from '@/lib/haptics';

export { describeDays } from '@/lib/datetime';

export type DayPickerProps = {
  /** Selected weekdays, 0 = Sunday. */
  value: number[];
  onChange: (days: number[]) => void;
  tone?: Tone;
};

export function DayPicker({ value, onChange, tone }: DayPickerProps) {
  const theme = useTheme();
  const fill = tone ? Swatches[tone].to : theme.tint;
  const onFill = tone ? '#FFFFFF' : theme.onTint;

  const toggle = (day: number) => {
    const next = value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort();
    // Never let the schedule become empty — a reminder with no days never fires.
    if (next.length === 0) return;
    haptics.selection();
    onChange(next);
  };

  return (
    <View style={styles.row}>
      {WEEKDAY_LABELS.map((label, day) => {
        const selected = value.includes(day);
        return (
          <PressableScale
            key={label}
            onPress={() => toggle(day)}
            scaleTo={0.9}
            accessibilityRole="checkbox"
            accessibilityLabel={label}
            accessibilityState={{ checked: selected }}
            style={[styles.day, { backgroundColor: selected ? fill : theme.fill }]}>
            <ThemedText type="subheadline" weight="700" color={selected ? onFill : theme.textSecondary}>
              {label.charAt(0)}
            </ThemedText>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.oneHalf, justifyContent: 'space-between' },
  day: {
    flex: 1,
    aspectRatio: 1,
    maxWidth: 46,
    maxHeight: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
