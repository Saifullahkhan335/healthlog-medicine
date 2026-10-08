import { useRouter } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useEffect } from 'react';
import { DynamicColorIOS } from 'react-native';

import { Colors } from '@/constants/theme';
import { useDoseSlots } from '@/data/medications';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { addNotificationTapListener } from '@/lib/notifications';
import { doseCounts } from '@/lib/schedule';

/**
 * The platform's own tab bar — Liquid Glass on iOS 26, Material 3 navigation on
 * Android — with SF Symbols and Material Symbols respectively.
 */
export default function TabsLayout() {
  const theme = useTheme();
  const router = useRouter();
  const now = useNow();
  const { data: slots } = useDoseSlots(now);
  const due = doseCounts(slots ?? [], now).due;

  // Reminders deep-link straight into the screen that clears them.
  useEffect(() => {
    const subscription = addNotificationTapListener((url) => {
      if (url) router.push(url as never);
    });
    return () => subscription.remove();
  }, [router]);

  const tint =
    process.env.EXPO_OS === 'ios'
      ? DynamicColorIOS({ light: Colors.light.tint, dark: Colors.dark.tint })
      : theme.tint;

  return (
    <NativeTabs tintColor={tint}>
      <NativeTabs.Trigger name="(today)">
        <NativeTabs.Trigger.Icon sf="sun.max.fill" md="wb_sunny" />
        <NativeTabs.Trigger.Label>Today</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(trends)">
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="monitoring" />
        <NativeTabs.Trigger.Label>Trends</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(meds)">
        <NativeTabs.Trigger.Icon sf="pills.fill" md="pill" />
        <NativeTabs.Trigger.Label>Meds</NativeTabs.Trigger.Label>
        {/* A dot rather than a count: a numbered badge squeezes the other labels. */}
        {due > 0 ? <NativeTabs.Trigger.Badge /> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(reports)">
        <NativeTabs.Trigger.Icon sf="doc.text.fill" md="description" />
        <NativeTabs.Trigger.Label>Reports</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="(more)">
        <NativeTabs.Trigger.Icon sf="square.grid.2x2.fill" md="apps" />
        <NativeTabs.Trigger.Label>Browse</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
