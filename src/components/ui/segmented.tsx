import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { haptics } from '@/lib/haptics';

export type SegmentedOption<T extends string> = { key: T; label: string };

export type SegmentedProps<T extends string> = {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  size?: 'sm' | 'md';
};

const PAD = 3;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

/**
 * A capsule segmented control in the iOS 26 style. The raised thumb slides to
 * the chosen segment so the eye follows the change instead of hunting for it.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  size = 'md',
}: SegmentedProps<T>) {
  const theme = useTheme();
  const scheme = useScheme();
  const reduced = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const x = useSharedValue(0);
  const placed = useRef(false);

  const index = Math.max(
    0,
    options.findIndex((option) => option.key === value)
  );
  const segmentWidth = trackWidth > 0 ? (trackWidth - PAD * 2) / options.length : 0;

  useEffect(() => {
    if (segmentWidth === 0) return;
    const target = index * segmentWidth;
    // The first placement jumps; only later changes slide.
    if (!placed.current || reduced) {
      x.set(target);
      placed.current = true;
    } else {
      x.set(withTiming(target, { duration: 240, easing: EASE_IN_OUT }));
    }
  }, [index, segmentWidth, reduced, x]);

  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event: LayoutChangeEvent) => setTrackWidth(event.nativeEvent.layout.width)}
      style={[styles.track, { backgroundColor: theme.fillStrong, minHeight: size === 'sm' ? 32 : 38 }]}>
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              width: segmentWidth,
              backgroundColor: theme.thumb,
              boxShadow:
                scheme === 'light'
                  ? '0 3px 8px rgba(0, 0, 0, 0.12), 0 1px 1px rgba(0, 0, 0, 0.04)'
                  : undefined,
            },
            thumbStyle,
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => {
              if (selected) return;
              haptics.selection();
              onChange(option.key);
            }}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            style={styles.segment}>
            <ThemedText
              type={size === 'sm' ? 'footnote' : 'subheadline'}
              weight={selected ? '600' : '500'}
              themeColor={selected ? 'text' : 'textSecondary'}
              numberOfLines={1}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: PAD,
  },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 999,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.one,
  },
});
