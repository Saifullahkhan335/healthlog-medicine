import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { LEVEL_LABEL, type RangeLevel } from '@/lib/metrics';

const SOFT = {
  normal: 'normalSoft',
  borderline: 'borderlineSoft',
  high: 'highSoft',
  low: 'lowSoft',
  critical: 'criticalSoft',
} as const satisfies Record<RangeLevel, string>;

const GLYPH: Record<RangeLevel, IconName> = {
  normal: 'checkCircle',
  borderline: 'info',
  high: 'arrowUp',
  low: 'arrowDown',
  critical: 'alert',
};

export type RangeBadgeProps = {
  level: RangeLevel;
  /** Overrides the default wording, e.g. "Very high" for a crisis reading. */
  label?: string;
  size?: 'sm' | 'md';
};

/**
 * Status is carried three ways — word, glyph and colour — so it still reads
 * correctly for colour-blind users and in high-contrast modes.
 */
export function RangeBadge({ level, label, size = 'sm' }: RangeBadgeProps) {
  const theme = useTheme();
  const md = size === 'md';
  return (
    <View
      style={[styles.badge, md && styles.badgeMd, { backgroundColor: theme[SOFT[level]] }]}
      accessibilityLabel={label ?? LEVEL_LABEL[level]}>
      <Icon name={GLYPH[level]} size={md ? 14 : 12} color={theme[level]} weight="bold" />
      <ThemedText type={md ? 'subheadline' : 'footnote'} weight="600" numberOfLines={1} color={theme[level]}>
        {label ?? LEVEL_LABEL[level]}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    gap: Spacing.one,
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: 3,
  },
  badgeMd: { paddingHorizontal: Spacing.twoHalf, paddingVertical: Spacing.oneHalf, gap: Spacing.oneHalf },
});
