import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { HeaderTextButton, useStackOptions } from '@/components/navigation/stack-options';
import { OnboardingFlow } from '@/components/onboarding/onboarding-flow';
import { Colors } from '@/constants/theme';
import { rescheduleAllMedications } from '@/data/med-reminders';
import { rescheduleAllReminders } from '@/data/reminders';
import { AppLockGate } from '@/lib/app-lock';
import { DATABASE_NAME, migrateDb } from '@/lib/db';
import { configureNotifications, hasNotificationPermission } from '@/lib/notifications';
import { SettingsProvider, useSettings } from '@/lib/settings';
import { useScheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useScheme();
  const isDark = scheme === 'dark';
  const palette = Colors[scheme];
  const baseTheme = isDark ? DarkTheme : DefaultTheme;

  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: palette.tint,
      background: palette.background,
      card: palette.background,
      text: palette.text,
      border: palette.separator,
    },
  };

  return (
    <SettingsProvider>
      <SQLiteProvider
        databaseName={DATABASE_NAME}
        onInit={migrateDb}
        onError={(error) => console.error('[HealthLog] database failed to open', error)}>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <AppLockGate>
            <Bootstrap />
            <AppRoutes />
          </AppLockGate>
        </ThemeProvider>
      </SQLiteProvider>
    </SettingsProvider>
  );
}

/**
 * One-time startup work: wire up notifications, re-sync scheduled reminders with
 * what is stored (they can drift after a reboot or a timezone change), and let go
 * of the splash screen.
 */
function Bootstrap() {
  const db = useSQLiteContext();

  useEffect(() => {
    configureNotifications();

    void (async () => {
      try {
        if (await hasNotificationPermission()) {
          await rescheduleAllReminders(db);
          await rescheduleAllMedications(db);
        }
      } catch (error) {
        console.warn('[HealthLog] could not refresh reminders', error);
      } finally {
        await SplashScreen.hideAsync();
      }
    })();
  }, [db]);

  return null;
}

function AppRoutes() {
  const { settings } = useSettings();
  const { largeTitle, inline, sheet } = useStackOptions();

  if (!settings.onboarded) return <OnboardingFlow />;

  const sheetWithCancel = (title: string) =>
    ({ navigation }: { navigation: { goBack: () => void } }) => ({
      ...sheet,
      title,
      headerLeft: () => <HeaderTextButton label="Cancel" onPress={() => navigation.goBack()} />,
    });

  return (
    <Stack screenOptions={inline}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="log/[metric]" options={sheetWithCancel('New Reading')} />
      <Stack.Screen name="log/symptom" options={sheetWithCancel('How You Feel')} />
      <Stack.Screen name="medication/edit" options={sheetWithCancel('Medication')} />
      <Stack.Screen name="reminder/edit" options={sheetWithCancel('Reminder')} />
      <Stack.Screen name="metric/[key]" options={{ title: '' }} />
      <Stack.Screen name="symptoms" options={{ ...largeTitle, title: 'Symptoms' }} />
      <Stack.Screen name="reminders" options={{ ...largeTitle, title: 'Reminders' }} />
      <Stack.Screen name="appointment-prep" options={{ ...largeTitle, title: 'Appointment Prep' }} />
      <Stack.Screen name="learn/index" options={{ ...largeTitle, title: 'Learn' }} />
      <Stack.Screen name="learn/[key]" options={{ title: '' }} />
      <Stack.Screen name="settings" options={{ ...largeTitle, title: 'Settings' }} />
    </Stack>
  );
}
