import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { formatTimeOfDay, parseTimeOfDay, serializeTimeOfDay } from '@/lib/datetime';

export type TimeFieldProps = {
  /** "HH:MM" */
  value: string;
  onChange: (value: string) => void;
  label?: string;
};

/** A grouped-list row: label on the left, the native compact time picker on the right. */
export function TimeField({ value, onChange, label = 'Time' }: TimeFieldProps) {
  const scheme = useScheme();
  const theme = useTheme();
  const { hour, minute } = parseTimeOfDay(value);
  const asDate = new Date();
  asDate.setHours(hour, minute, 0, 0);

  const commit = (date: Date) =>
    onChange(serializeTimeOfDay({ hour: date.getHours(), minute: date.getMinutes() }));

  return (
    <View style={styles.row}>
      <ThemedText type="body" style={styles.label}>
        {label}
      </ThemedText>
      {process.env.EXPO_OS === 'ios' ? (
        <DateTimePicker
          value={asDate}
          mode="time"
          display="compact"
          accentColor={theme.tint}
          themeVariant={scheme}
          accessibilityLabel={label}
          onChange={(_event, picked) => {
            if (picked) commit(picked);
          }}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}, ${formatTimeOfDay(value)}. Change`}
          onPress={() =>
            DateTimePickerAndroid.open({
              value: asDate,
              mode: 'time',
              onChange: (event, picked) => {
                if (event.type === 'set' && picked) commit(picked);
              },
            })
          }
          style={({ pressed }) => [styles.pill, { backgroundColor: theme.fill }, pressed && styles.pressed]}>
          <ThemedText type="body" weight="600" themeColor="tint">
            {formatTimeOfDay(value)}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.oneHalf,
  },
  label: { flex: 1 },
  pill: { borderRadius: 10, paddingHorizontal: Spacing.twoHalf, paddingVertical: Spacing.oneHalf },
  pressed: { opacity: 0.6 },
});
