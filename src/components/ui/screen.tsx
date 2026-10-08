import { useRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing, withAlpha, type Tone } from '@/constants/theme';
import { useScheme, useTheme, useTone } from '@/hooks/use-theme';

export type ScreenProps = {
  children: ReactNode;
  /** Pinned to the bottom and kept above the keyboard — used for a form's primary action. */
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  /** A wash of colour behind the navigation bar, as in Health and Fitness. */
  glow?: Tone;
  /** Tab roots: the native tab bar already reserves the bottom inset. */
  tab?: boolean;
};

/**
 * The scroll container every screen shares. The ScrollView is the screen's
 * first native child, so the large title collapses and the tab bar / header
 * pick up scroll-edge effects, and content insets adjust automatically.
 */
export function Screen({ children, footer, contentStyle, glow, tab = false }: ScreenProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const glowColor = useTone(glow ?? 'gray');
  const insets = useSafeAreaInsets();
  const rootRef = useRef<View>(null);
  const [windowY, setWindowY] = useState(0);

  // iOS insets for the home indicator through contentInsetAdjustmentBehavior;
  // Android draws edge to edge, so stack screens pad for it themselves.
  const bottomInset = process.env.EXPO_OS === 'ios' || tab || footer ? 0 : insets.bottom;

  const scroll = (
    <ScrollView
      style={[
        styles.scroll,
        { backgroundColor: theme.background },
        glow && {
          experimental_backgroundImage: `linear-gradient(180deg, ${withAlpha(glowColor, scheme === 'dark' ? 0.3 : 0.2)} 0%, ${withAlpha(glowColor, 0)} 38%)`,
        },
      ]}
      contentContainerStyle={styles.scrollContent}
      contentInsetAdjustmentBehavior="automatic"
      automaticallyAdjustKeyboardInsets={!footer}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled">
      <View style={[styles.inner, { paddingBottom: Spacing.five + bottomInset }, contentStyle]}>
        {children}
      </View>
    </ScrollView>
  );

  if (!footer) return scroll;

  return (
    <View
      ref={rootRef}
      style={[styles.root, { backgroundColor: theme.background }]}
      onLayout={() => rootRef.current?.measureInWindow((_x, y) => setWindowY(y))}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}
        // A sheet sits below the top of the window; the offset keeps the footer
        // flush with the keyboard instead of tucked under it.
        keyboardVerticalOffset={windowY}>
        {scroll}
        <View
          style={[
            styles.footer,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(insets.bottom, Spacing.three),
            },
          ]}>
          <View
            pointerEvents="none"
            style={[
              styles.fade,
              {
                experimental_backgroundImage: `linear-gradient(180deg, ${withAlpha(theme.background, 0)} 0%, ${theme.background} 100%)`,
              },
            ]}
          />
          <View style={styles.footerInner}>{footer}</View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.twoHalf,
  },
  fade: { position: 'absolute', left: 0, right: 0, top: -Spacing.four, height: Spacing.four },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
  },
});
