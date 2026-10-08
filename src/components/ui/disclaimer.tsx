import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const DISCLAIMER_SHORT =
  'HealthLog is a record-keeping tool, not a diagnosis. Reference ranges are general guidance — your doctor sets your targets.';

export const DISCLAIMER_LONG =
  'HealthLog helps you keep and share your own health record. It does not diagnose, treat or give medical advice, and the ranges it shows are general population guidance that may not fit you. Always talk to a qualified clinician about your readings, and seek urgent care if you feel unwell.';

export type DisclaimerProps = {
  variant?: 'short' | 'long';
  text?: string;
  /** Raises the note into a tinted callout for safety-critical messages. */
  urgent?: boolean;
};

/**
 * Shown on every screen that interprets a number. This is both an ethical
 * requirement and what keeps a consumer health app on the right side of the
 * line between tracking and diagnosing. It reads as a quiet footnote, the way
 * Apple sets explanatory text under a group — unless it is urgent.
 */
export function Disclaimer({ variant = 'short', text, urgent = false }: DisclaimerProps) {
  const theme = useTheme();
  const body = text ?? (variant === 'long' ? DISCLAIMER_LONG : DISCLAIMER_SHORT);

  if (urgent) {
    return (
      <View style={[styles.urgent, { backgroundColor: theme.highSoft }]} accessibilityRole="alert">
        <Icon name="alert" size={18} color={theme.high} weight="semibold" />
        <ThemedText type="subheadline" weight="500" color={theme.high} style={styles.text}>
          {body}
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Icon name="info" size={14} color={theme.textTertiary} weight="semibold" />
      <ThemedText type="footnote" themeColor="textSecondary" style={styles.text}>
        {body}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: Spacing.oneHalf,
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.one,
  },
  urgent: {
    flexDirection: 'row',
    gap: Spacing.twoHalf,
    alignItems: 'flex-start',
    borderRadius: 18,
    borderCurve: 'continuous',
    padding: Spacing.three,
  },
  text: { flex: 1 },
});
