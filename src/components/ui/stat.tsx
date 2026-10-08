import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type StatProps = {
  label: string;
  value: string;
  /** A unit or qualifier set small after the value, e.g. "mmHg" or "%". */
  unit?: string;
  caption?: string;
  /** Colours the value, e.g. a category tone. */
  color?: string;
};

export function Stat({ label, value, unit, caption, color }: StatProps) {
  return (
    <View style={styles.wrap}>
      <ThemedText type="footnote" weight="500" themeColor="textSecondary" numberOfLines={2}>
        {label}
      </ThemedText>
      <View style={styles.valueRow}>
        <ThemedText
          type="valueSmall"
          color={color}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          style={styles.value}>
          {value}
        </ThemedText>
        {unit ? (
          <ThemedText type="footnote" weight="600" themeColor="textSecondary">
            {unit}
          </ThemedText>
        ) : null}
      </View>
      {caption ? (
        <ThemedText type="caption" themeColor="textSecondary" numberOfLines={2}>
          {caption}
        </ThemedText>
      ) : null}
    </View>
  );
}

/** Stats side by side, divided by hairlines like Health's detail summaries. */
export function StatRow({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View style={styles.row}>
      {items.map((item, index) => (
        <Fragment key={item.key ?? index}>
          {index > 0 ? <View style={[styles.divider, { backgroundColor: theme.separator }]} /> : null}
          {item}
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 2, minWidth: 0 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  value: { flexShrink: 1 },
  row: { flexDirection: 'row', gap: Spacing.twoHalf, alignItems: 'stretch' },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: 2 },
});
