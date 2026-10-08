import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { useNow } from '@/hooks/use-now';
import { nowMs } from '@/lib/clock';
import { addDays, formatTime, relativeDay } from '@/lib/datetime';
import { haptics } from '@/lib/haptics';

export type WhenFieldProps = {
  value: number;
  onChange: (timestamp: number) => void;
  label?: string;
};

/**
 * Back-dating needs to be easy without getting in the way of the common case,
 * so the field defaults to now, offers shortcuts, and only then a picker.
 * Renders as one block of a grouped list.
 */
export function WhenField({ value, onChange, label = 'Taken' }: WhenFieldProps) {
  const scheme = useScheme();
  const theme = useTheme();
  const now = useNow();

  const commit = (timestamp: number) => onChange(Math.min(timestamp, nowMs()));

  const openAndroidPicker = () => {
    DateTimePickerAndroid.open({
      value: new Date(value),
      mode: 'date',
      maximumDate: new Date(),
      onChange: (dateEvent, picked) => {
        if (dateEvent.type !== 'set' || !picked) return;
        DateTimePickerAndroid.open({
          value: new Date(value),
          mode: 'time',
          onChange: (timeEvent, time) => {
            if (timeEvent.type !== 'set' || !time) return;
            const merged = new Date(picked);
            merged.setHours(time.getHours(), time.getMinutes(), 0, 0);
            commit(merged.getTime());
          },
        });
      },
    });
  };

  const shortcuts = [
    { label: 'Now', at: nowMs() },
    { label: '1 hour ago', at: now - 3_600_000 },
    { label: 'Yesterday', at: addDays(value, -1) },
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <ThemedText type="body" style={styles.label}>
          {label}
        </ThemedText>
        {process.env.EXPO_OS === 'ios' ? (
          <DateTimePicker
            value={new Date(value)}
            mode="datetime"
            display="compact"
            maximumDate={new Date()}
            accentColor={theme.tint}
            themeVariant={scheme}
            accessibilityLabel={label}
            onChange={(_event, picked) => {
              if (picked) commit(picked.getTime());
            }}
          />
        ) : (
          <Pressable
            onPress={openAndroidPicker}
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${relativeDay(value)} at ${formatTime(value)}. Change`}
            style={({ pressed }) => [styles.pill, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
            <ThemedText type="body" weight="600" themeColor="tint">
              {relativeDay(value)} · {formatTime(value)}
            </ThemedText>
          </Pressable>
        )}
      </View>

      <View style={styles.chips}>
        {shortcuts.map((shortcut) => (
          <Pressable
            key={shortcut.label}
            onPress={() => {
              haptics.selection();
              commit(shortcut.at);
            }}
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
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  label: { flex: 1 },
  pill: { borderRadius: 10, paddingHorizontal: Spacing.twoHalf, paddingVertical: Spacing.oneHalf },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  chip: { borderRadius: 999, paddingHorizontal: Spacing.twoHalf, paddingVertical: Spacing.oneHalf },
  pressed: { opacity: 0.6 },
});
