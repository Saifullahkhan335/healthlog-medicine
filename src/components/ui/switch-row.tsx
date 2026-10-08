import { StyleSheet, Switch, View } from 'react-native';

import type { IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { Spacing, type Tone } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type SwitchRowProps = {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  icon?: IconName;
  tone?: Tone;
};

/** A grouped-list row with a native switch. Put it inside a `ListGroup`. */
export function SwitchRow({
  label,
  description,
  value,
  onValueChange,
  disabled = false,
  icon,
  tone = 'gray',
}: SwitchRowProps) {
  const theme = useTheme();

  return (
    <View style={[styles.row, disabled && styles.disabled]}>
      {icon ? <IconTile icon={icon} tone={tone} /> : null}
      <View style={styles.labels}>
        <ThemedText type="body">{label}</ThemedText>
        {description ? (
          <ThemedText type="footnote" themeColor="textSecondary">
            {description}
          </ThemedText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ true: theme.switchOn, false: theme.fillStrong }}
        thumbColor={process.env.EXPO_OS === 'android' ? (value ? '#FFFFFF' : theme.card) : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  labels: { flex: 1, gap: 2 },
  disabled: { opacity: 0.5 },
});
