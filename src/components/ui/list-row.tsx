import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type Tone } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';

/** Where row separators start: after an icon tile, or flush with the text. */
const INSET = { icon: Spacing.three + 30 + Spacing.twoHalf, text: Spacing.three, none: 0 } as const;

export type ListGroupProps = {
  children: ReactNode;
  inset?: keyof typeof INSET;
  style?: StyleProp<ViewStyle>;
};

/**
 * An inset grouped list, as in Settings and Health: rows on one rounded
 * surface, divided by hairlines that start where the text does.
 */
export function ListGroup({ children, inset = 'icon', style }: ListGroupProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const rows = Children.toArray(children).filter(isValidElement);

  return (
    <View
      style={[
        {
          backgroundColor: theme.card,
          borderRadius: Radius.xl,
          borderCurve: 'continuous',
          overflow: 'hidden',
          boxShadow: scheme === 'light' ? '0 1px 2px rgba(0, 0, 0, 0.03), 0 6px 20px rgba(0, 0, 0, 0.04)' : undefined,
        },
        style,
      ]}>
      {rows.map((row, index) => (
        <Fragment key={row.key ?? index}>
          {index > 0 ? (
            <View
              style={{
                height: StyleSheet.hairlineWidth,
                marginLeft: INSET[inset],
                backgroundColor: theme.separator,
              }}
            />
          ) : null}
          {row}
        </Fragment>
      ))}
    </View>
  );
}

export type ListRowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** Colours the icon tile. Without a tone the glyph sits bare in the tint colour. */
  tone?: Tone;
  value?: string;
  right?: ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
  destructive?: boolean;
  /** Centres a lone action label, like "Delete All Data" in Settings. */
  centered?: boolean;
  /** Sets the title in the accent colour, for action rows like "Add Medication". */
  tinted?: boolean;
  accessibilityHint?: string;
  accessibilityLabel?: string;
};

export function ListRow({
  title,
  subtitle,
  icon,
  tone,
  value,
  right,
  onPress,
  showChevron,
  destructive = false,
  centered = false,
  tinted = false,
  accessibilityHint,
  accessibilityLabel,
}: ListRowProps) {
  const theme = useTheme();
  const chevron = showChevron ?? Boolean(onPress && !centered && !tinted);
  const titleColor = destructive ? theme.high : centered || tinted ? theme.tint : theme.text;

  const body = (
    <>
      {icon && tone ? <IconTile icon={icon} tone={destructive ? 'red' : tone} /> : null}
      {icon && !tone ? (
        <View style={styles.bareIcon}>
          <Icon name={icon} size={20} color={destructive ? theme.high : theme.tint} />
        </View>
      ) : null}

      <View style={[styles.labels, centered && styles.centered]}>
        <ThemedText type="body" color={titleColor} numberOfLines={2}>
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={3}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      {value ? (
        <ThemedText type="body" themeColor="textSecondary" numberOfLines={1} style={styles.value}>
          {value}
        </ThemedText>
      ) : null}
      {right}
      {chevron ? <Icon name="chevron" size={14} color={theme.textTertiary} weight="semibold" /> : null}
    </>
  );

  if (!onPress) return <View style={styles.row}>{body}</View>;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (subtitle ? `${title}. ${subtitle}` : title)}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.fillStrong }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
  },
  bareIcon: { width: 30, alignItems: 'center' },
  labels: { flex: 1, gap: 2 },
  centered: { alignItems: 'center' },
  value: { flexShrink: 0, maxWidth: '45%' },
});
