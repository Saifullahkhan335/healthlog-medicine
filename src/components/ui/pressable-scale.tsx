import type { ReactNode } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

export type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far the element sinks while pressed. Buttons 0.96, cards 0.98. */
  scaleTo?: number;
};

/**
 * Press feedback for button-like elements: the element sinks on press-in and
 * springs back on release, so the response starts the instant a finger lands.
 * Runs on the UI thread; with Reduce Motion on it dims instead of scaling.
 */
export function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const reduced = useReducedMotion();
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => {
    const progress = pressed.get();
    return reduced
      ? { opacity: 1 - progress * 0.3 }
      : { transform: [{ scale: 1 - progress * (1 - scaleTo) }], opacity: 1 - progress * 0.1 };
  });

  return (
    <AnimatedPressable
      {...rest}
      pressRetentionOffset={{ top: 16, left: 16, right: 16, bottom: 16 }}
      onPressIn={(event: GestureResponderEvent) => {
        pressed.set(withTiming(1, { duration: 110, easing: EASE_OUT }));
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        pressed.set(withTiming(0, { duration: 180, easing: EASE_OUT }));
        onPressOut?.(event);
      }}
      style={[style, animatedStyle]}>
      {children}
    </AnimatedPressable>
  );
}
