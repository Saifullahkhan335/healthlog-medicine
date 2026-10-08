import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export type SectionAction = { label: string; onPress: () => void };

export type SectionProps = {
  title?: string;
  /**
   * `large` is the bold dashboard header from Health's Summary ("Pinned");
   * `grouped` is the small-caps label above a Settings group.
   */
  variant?: 'large' | 'grouped';
  /** A trailing link such as "Show All" or "Edit". */
  action?: SectionAction;
  /** Explanatory text under the group, in the Settings footer style. */
  footer?: string;
  children: ReactNode;
};

export function Section({ title, variant = 'grouped', action, footer, children }: SectionProps) {
  const large = variant === 'large';

  return (
    <View style={styles.section}>
      {title || action ? (
        <View style={[styles.header, large ? styles.headerLarge : styles.headerGrouped]}>
          {title ? (
            <ThemedText
              type={large ? 'title3' : 'overline'}
              weight={large ? '700' : undefined}
              themeColor={large ? 'text' : 'textSecondary'}
              accessibilityRole="header"
              style={styles.title}>
              {title}
            </ThemedText>
          ) : (
            <View style={styles.title} />
          )}
          {action ? (
            <Pressable
              onPress={action.onPress}
              accessibilityRole="button"
              hitSlop={12}
              style={({ pressed }) => pressed && styles.pressed}>
              <ThemedText type={large ? 'body' : 'footnote'} themeColor="tint">
                {action.label}
              </ThemedText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
      {footer ? (
        <ThemedText type="footnote" themeColor="textSecondary" style={styles.footer}>
          {footer}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two },
  header: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.two },
  headerLarge: { paddingHorizontal: Spacing.one, paddingTop: Spacing.one },
  headerGrouped: { paddingHorizontal: Spacing.three },
  title: { flex: 1 },
  footer: { paddingHorizontal: Spacing.three },
  pressed: { opacity: 0.5 },
});
