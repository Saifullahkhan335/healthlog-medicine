import * as Haptics from 'expo-haptics';

/**
 * One haptic per user action, fired in the same frame as the visual change.
 * Haptics are never the only feedback — every caller also changes what is on
 * screen — so failures and unsupported devices are ignored.
 */
export const haptics = {
  /** A value ticked over: segment, chip, day, severity step. */
  selection() {
    if (process.env.EXPO_OS === 'web') return;
    void Haptics.selectionAsync().catch(() => {});
  },
  /** A small commitment: a dose marked, a stepper nudged. */
  light() {
    if (process.env.EXPO_OS === 'web') return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  success() {
    if (process.env.EXPO_OS === 'web') return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warning() {
    if (process.env.EXPO_OS === 'web') return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
};
