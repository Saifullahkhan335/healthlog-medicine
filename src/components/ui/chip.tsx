import { StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Swatches, type Tone } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { haptics } from '@/lib/haptics';

export type ChipProps = {
  label: string;
  onPress: () => void;
  selected?: boolean;
  icon?: IconName;
  /** Selected chips fill with this category colour instead of the accent. */
  tone?: Tone;
  accessibilityHint?: string;
};

export function Chip({ label, onPress, selected = false, icon, tone, accessibilityHint }: ChipProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const accent = tone ? Swatches[tone].to : theme.tint;
  const fg = selected ? (tone ? '#FFFFFF' : theme.onTint) : theme.text;
  const glyph = selected ? fg : tone ? Swatches[tone][scheme] : theme.textSecondary;

  return (
    <PressableScale
      onPress={() => {
        haptics.selection();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { backgroundColor: selected ? accent : theme.card },
        !selected && scheme === 'light' && styles.lifted,
      ]}>
      {selected && !icon ? <Icon name="check" size={13} color={fg} weight="bold" /> : null}
      {icon ? <Icon name={icon} size={15} color={glyph} weight="semibold" /> : null}
      <ThemedText type="subheadline" weight={selected ? '600' : '500'} color={fg}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.oneHalf,
    minHeight: 38,
    paddingHorizontal: Spacing.twoHalf + 2,
    borderRadius: 999,
  },
  lifted: { boxShadow: '0 1px 2px rgba(0, 0, 0, 0.06), 0 2px 8px rgba(0, 0, 0, 0.04)' },
});
