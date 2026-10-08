/**
 * Thin wrapper over expo-notifications for local reminders only. HealthLog never
 * sends anything to a push service — reminders are scheduled on the device, so
 * they work offline and no health data leaves the phone.
 *
 * The module is loaded lazily and behind a try/catch because `expo-notifications`
 * throws at *import* time in Expo Go (push support was removed in SDK 53). A
 * static import would take the whole app down with it, so instead reminders
 * simply report themselves as unavailable and every other feature keeps working.
 */

import type * as NotificationsModule from 'expo-notifications';
import { Platform } from 'react-native';

import { parseTimeOfDay } from '@/lib/datetime';

const CHANNEL_ID = 'reminders';

type Notifications = typeof NotificationsModule;

let loaded: Notifications | null | undefined;

function getNotifications(): Notifications | null {
  if (loaded !== undefined) return loaded;

  if (Platform.OS === 'web') {
    loaded = null;
    return loaded;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('expo-notifications') as Notifications;
  } catch (error) {
    console.warn(
      '[HealthLog] reminders are unavailable in this runtime (a development build is needed)',
      error
    );
    loaded = null;
  }
  return loaded;
}

/** False on web and in runtimes such as Expo Go where the module cannot load. */
export const NOTIFICATIONS_SUPPORTED = getNotifications() !== null;

let configured = false;

export function configureNotifications(): void {
  const api = getNotifications();
  if (!api || configured) return;
  configured = true;

  api.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  if (Platform.OS === 'android') {
    void api
      .setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Reminders',
        importance: api.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#0E6E77',
      })
      .catch((error: unknown) => console.warn('[HealthLog] channel setup failed', error));
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  const api = getNotifications();
  if (!api) return false;
  const current = await api.getPermissionsAsync();
  return current.granted || current.ios?.status === api.IosAuthorizationStatus.PROVISIONAL;
}

export async function requestNotificationPermission(): Promise<boolean> {
  const api = getNotifications();
  if (!api) return false;
  configureNotifications();
  if (await hasNotificationPermission()) return true;

  const result = await api.requestPermissionsAsync({
    ios: { allowAlert: true, allowBadge: false, allowSound: true },
  });
  return result.granted || result.ios?.status === api.IosAuthorizationStatus.PROVISIONAL;
}

export type RecurringReminder = {
  title: string;
  body: string;
  /** Deep link opened when the reminder is tapped, e.g. `/log/bp`. */
  url?: string;
  /** "HH:MM" local time. */
  time: string;
  /** Weekdays, 0 = Sunday. */
  days: number[];
};

/**
 * Schedules one repeating notification per weekday (or a single daily trigger
 * when every day is selected) and returns the ids so they can be cancelled.
 */
export async function scheduleRecurring(reminder: RecurringReminder): Promise<string[]> {
  const api = getNotifications();
  if (!api) return [];
  configureNotifications();

  const { hour, minute } = parseTimeOfDay(reminder.time);
  const content: NotificationsModule.NotificationContentInput = {
    title: reminder.title,
    body: reminder.body,
    data: reminder.url ? { url: reminder.url } : {},
  };

  const everyDay = reminder.days.length >= 7;
  const ids: string[] = [];

  try {
    if (everyDay) {
      ids.push(
        await api.scheduleNotificationAsync({
          content,
          trigger: {
            type: api.SchedulableTriggerInputTypes.DAILY,
            channelId: CHANNEL_ID,
            hour,
            minute,
          },
        })
      );
    } else {
      for (const day of reminder.days) {
        ids.push(
          await api.scheduleNotificationAsync({
            content,
            trigger: {
              type: api.SchedulableTriggerInputTypes.WEEKLY,
              channelId: CHANNEL_ID,
              // expo-notifications uses 1–7 with 1 = Sunday; our days are 0–6.
              weekday: day + 1,
              hour,
              minute,
            },
          })
        );
      }
    }
  } catch (error) {
    console.warn('[HealthLog] failed to schedule reminder', error);
  }

  return ids;
}

export async function cancelNotifications(ids: string[]): Promise<void> {
  const api = getNotifications();
  if (!api) return;
  await Promise.all(
    ids.map((id) =>
      api.cancelScheduledNotificationAsync(id).catch(() => {
        // Already fired or cancelled — nothing to clean up.
      })
    )
  );
}

export async function scheduledCount(): Promise<number> {
  const api = getNotifications();
  if (!api) return 0;
  const all = await api.getAllScheduledNotificationsAsync();
  return all.length;
}

export function addNotificationTapListener(
  handler: (url: string | null) => void
): { remove: () => void } {
  const api = getNotifications();
  if (!api) return { remove: () => {} };
  return api.addNotificationResponseReceivedListener((response) => {
    const url = response.notification.request.content.data?.url;
    handler(typeof url === 'string' ? url : null);
  });
}
