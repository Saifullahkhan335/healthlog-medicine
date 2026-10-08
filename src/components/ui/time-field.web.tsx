import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatTimeOfDay, parseTimeOfDay, serializeTimeOfDay } from '@/lib/datetime';

export type TimeFieldProps = {
  value: string;
  onChange: (value: string) => void;
  label?: string;
};

const SHIFTS = [
  { label: '−1 h', minutes: -60 },
  { label: '−15 m', minutes: -15 },
  { label: '+15 m', minutes: 15 },
  { label: '+1 h', minutes: 60 },
];

/** Web build: shift the time in steps instead of opening a native dialog. */
export function TimeField({ value, onChange, label = 'Time' }: TimeFieldProps) {
  const theme = useTheme();
  const shift = (minutes: number) => {
    const { hour, minute } = parseTimeOfDay(value);
    const total = (hour * 60 + minute + minutes + 1440) % 1440;
    onChange(serializeTimeOfDay({ hour: Math.floor(total / 60), minute: total % 60 }));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ThemedText type="body" style={styles.label}>
          {label}
        </ThemedText>
        <ThemedText type="body" weight="600" themeColor="tint">
          {formatTimeOfDay(value)}
        </ThemedText>
      </View>
      <View style={styles.chips}>
        {SHIFTS.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => shift(item.minutes)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${item.label}`}
            style={({ pressed }) => [styles.chip, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
            <ThemedText type="footnote" weight="600">
              {item.label}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.twoHalf, gap: Spacing.two },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.twoHalf, paddingVertical: Spacing.oneHalf },
  pressed: { opacity: 0.6 },
});
