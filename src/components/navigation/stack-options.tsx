import type { NativeStackNavigationOptions } from 'expo-router/native-stack';
import { Platform, Pressable } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

const IS_IOS = process.env.EXPO_OS === 'ios';
/** iOS 26 draws Liquid Glass bars with its own scroll-edge effect. */
const IS_IOS_26 = IS_IOS && Number.parseInt(String(Platform.Version), 10) >= 26;

/**
 * Navigation bar styles shared by every stack:
 * - `largeTitle`: tab roots and top-level lists. Transparent over the content so
 *   the large title collapses into a blurred (or Liquid Glass) bar on scroll.
 * - `inline`: pushed detail screens with a small centred title.
 * - `sheet`: modal forms on the grouped background.
 */
export function useStackOptions() {
  const theme = useTheme();

  const base: NativeStackNavigationOptions = {
    headerTintColor: theme.tint,
    headerTitleStyle: { color: theme.text },
    headerShadowVisible: false,
    headerBackButtonDisplayMode: 'minimal',
    contentStyle: { backgroundColor: theme.background },
  };

  const translucent: NativeStackNavigationOptions = IS_IOS
    ? {
        headerTransparent: true,
        headerBlurEffect: IS_IOS_26 ? undefined : 'systemChromeMaterial',
        headerLargeStyle: { backgroundColor: 'transparent' },
      }
    : { headerStyle: { backgroundColor: theme.background } };

  const largeTitle: NativeStackNavigationOptions = {
    ...base,
    ...translucent,
    headerLargeTitleEnabled: true,
    headerLargeTitleShadowVisible: false,
    headerLargeTitleStyle: { color: theme.text },
  };

  const inline: NativeStackNavigationOptions = {
    ...base,
    ...translucent,
    headerLargeTitleEnabled: false,
  };

  const sheet: NativeStackNavigationOptions = {
    ...base,
    presentation: 'modal',
    headerStyle: { backgroundColor: theme.background },
    headerLargeTitleEnabled: false,
  };

  return { largeTitle, inline, sheet };
}

/** A plain text bar button, e.g. "Cancel" on a sheet. */
export function HeaderTextButton({
  label,
  onPress,
  bold = false,
}: {
  label: string;
  onPress: () => void;
  bold?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      hitSlop={12}
      style={({ pressed }) => [{ paddingHorizontal: IS_IOS_26 ? 8 : 0 }, pressed && { opacity: 0.5 }]}>
      <ThemedText type="body" weight={bold ? '600' : '400'} themeColor="tint">
        {label}
      </ThemedText>
    </Pressable>
  );
}

/** An SF Symbol bar button, e.g. "+" to add. */
export function HeaderIconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={12}
      style={({ pressed }) => [
        { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
        pressed && { opacity: 0.5 },
      ]}>
      <Icon name={icon} size={20} color={theme.tint} weight="semibold" />
    </Pressable>
  );
}
