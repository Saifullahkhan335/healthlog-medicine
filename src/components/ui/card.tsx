import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/components/ui/pressable-scale';
import { Radius, Spacing, withAlpha, type Tone } from '@/constants/theme';
import { useScheme, useTheme, useTone } from '@/hooks/use-theme';

export type CardProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Turns the card into a button. */
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  padded?: boolean;
  /** A soft wash of a category colour in the top corner, as on Health highlights. */
  glow?: Tone;
};

export function Card({
  children,
  style,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  padded = true,
  glow,
}: CardProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const glowColor = useTone(glow ?? 'gray');

  const base: StyleProp<ViewStyle> = [
    {
      backgroundColor: theme.card,
      borderRadius: Radius.xl,
      borderCurve: 'continuous',
      overflow: 'hidden',
      boxShadow: scheme === 'light' ? '0 1px 2px rgba(0, 0, 0, 0.03), 0 6px 20px rgba(0, 0, 0, 0.04)' : undefined,
    },
    glow && {
      experimental_backgroundImage: `radial-gradient(circle at top right, ${withAlpha(glowColor, scheme === 'dark' ? 0.24 : 0.14)} 0%, ${withAlpha(glowColor, 0)} 62%)`,
    },
    padded && { padding: Spacing.three, gap: Spacing.twoHalf },
    style,
  ];

  if (!onPress) return <View style={base}>{children}</View>;

  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={base}>
      {children}
    </PressableScale>
  );
}
