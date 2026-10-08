import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { nowMs } from '@/lib/clock';
import { addDays, formatTime, relativeDay } from '@/lib/datetime';

export type WhenFieldProps = {
  value: number;
  onChange: (timestamp: number) => void;
  label?: string;
};

/**
 * Web build: the native picker has no web implementation, so the timestamp is
 * nudged with relative shortcuts instead. Same data, no broken dependency.
 */
export function WhenField({ value, onChange, label = 'Taken' }: WhenFieldProps) {
  const theme = useTheme();
  const commit = (timestamp: number) => onChange(Math.min(timestamp, nowMs()));

  const shortcuts = [
    { label: 'Now', at: nowMs() },
    { label: '−15 min', at: value - 900_000 },
    { label: '−1 hour', at: value - 3_600_000 },
    { label: '−1 day', at: addDays(value, -1) },
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ThemedText type="body" style={styles.label}>
          {label}
        </ThemedText>
        <ThemedText type="body" weight="600" themeColor="tint">
          {relativeDay(value)} · {formatTime(value)}
        </ThemedText>
      </View>
      <View style={styles.chips}>
        {shortcuts.map((shortcut) => (
          <Pressable
            key={shortcut.label}
            onPress={() => commit(shortcut.at)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.chip, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
            <ThemedText type="footnote" weight="600" themeColor="textSecondary">
              {shortcut.label}
            </ThemedText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.twoHalf, gap: Spacing.twoHalf },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.twoHalf, paddingVertical: Spacing.oneHalf },
  pressed: { opacity: 0.6 },
});
