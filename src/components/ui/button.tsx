import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ThemedText, type TextType } from '@/components/themed-text';
import { Spacing, Swatches, toneGradient, withAlpha, type Tone } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';

/**
 * - `primary`: filled, for the one action that moves the screen forward.
 * - `tinted`: soft fill in the accent, for secondary actions.
 * - `gray`: neutral fill.
 * - `plain`: text only.
 * - `destructive`: soft red fill.
 */
export type ButtonVariant = 'primary' | 'tinted' | 'gray' | 'plain' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** Paints `primary`/`tinted` in a category colour instead of the accent. */
  tone?: Tone;
  disabled?: boolean;
  loading?: boolean;
  /** Stretches the button to fill its container. */
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

const SIZES: Record<ButtonSize, { height: number; padding: number; text: TextType; icon: number }> = {
  sm: { height: 34, padding: Spacing.twoHalf, text: 'subheadline', icon: 14 },
  md: { height: 46, padding: Spacing.threeHalf, text: 'body', icon: 17 },
  lg: { height: 56, padding: Spacing.four, text: 'headline', icon: 19 },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  tone,
  disabled = false,
  loading = false,
  full = false,
  style,
  accessibilityHint,
}: ButtonProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const accent = tone ? Swatches[tone][scheme] : theme.tint;

  const palette: Record<ButtonVariant, { bg: string; fg: string }> = {
    primary: { bg: tone ? Swatches[tone].to : theme.tint, fg: tone ? '#FFFFFF' : theme.onTint },
    tinted: { bg: tone ? withAlpha(accent, scheme === 'dark' ? 0.22 : 0.13) : theme.tintSoft, fg: accent },
    gray: { bg: theme.fill, fg: theme.text },
    plain: { bg: 'transparent', fg: theme.tint },
    destructive: { bg: theme.highSoft, fg: theme.high },
  };
  const { bg, fg } = palette[variant];
  const metrics = SIZES[size];
  const inactive = disabled || loading;

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={[
        styles.base,
        {
          minHeight: metrics.height,
          paddingHorizontal: metrics.padding,
          backgroundColor: bg,
        },
        variant === 'primary' && tone && { experimental_backgroundImage: toneGradient(tone, 180) },
        variant === 'primary' &&
          scheme === 'light' && { boxShadow: `0 6px 16px ${withAlpha(tone ? Swatches[tone].to : theme.tint, 0.28)}` },
        full && styles.full,
        disabled && styles.disabled,
        style,
      ]}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : icon ? (
          <Icon name={icon} size={metrics.icon} color={fg} weight="semibold" />
        ) : null}
        <ThemedText type={metrics.text} weight="600" color={fg} numberOfLines={1} style={styles.label}>
          {label}
        </ThemedText>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  full: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, justifyContent: 'center' },
  label: { textAlign: 'center', flexShrink: 1 },
  disabled: { opacity: 0.4 },
});
