/**
 * `expo-notifications` throws at import time in some runtimes (Expo Go on
 * Android, where push support was removed in SDK 53). A static import would take
 * the entire app down, so these tests pin the degradation behaviour.
 */

/* eslint-disable @typescript-eslint/no-require-imports */
type NotificationsLib = typeof import('@/lib/notifications');
type ExpoNotifications = typeof import('expo-notifications');

// jest runs these as CommonJS, so the module under test is re-required after each
// `jest.resetModules()` rather than dynamically imported.
const loadModule = (): NotificationsLib => require('@/lib/notifications');
const loadApi = (): jest.Mocked<ExpoNotifications> => require('expo-notifications');

describe('when expo-notifications cannot be loaded', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.doMock('expo-notifications', () => {
      throw new Error('removed from Expo Go with the release of SDK 53');
    });
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.dontMock('expo-notifications');
    jest.restoreAllMocks();
  });

  it('reports reminders as unsupported rather than throwing', () => {
    const notifications = loadModule();
    expect(notifications.NOTIFICATIONS_SUPPORTED).toBe(false);
  });

  it('turns every scheduling call into a safe no-op', async () => {
    const notifications = loadModule();
    expect(() => notifications.configureNotifications()).not.toThrow();
    await expect(notifications.hasNotificationPermission()).resolves.toBe(false);
    await expect(notifications.requestNotificationPermission()).resolves.toBe(false);
    await expect(
      notifications.scheduleRecurring({ title: 'x', body: 'y', time: '08:00', days: [1] })
    ).resolves.toEqual([]);
    await expect(notifications.cancelNotifications(['a'])).resolves.toBeUndefined();
    await expect(notifications.scheduledCount()).resolves.toBe(0);
  });

  it('hands back a listener subscription that can still be removed', () => {
    const notifications = loadModule();
    const subscription = notifications.addNotificationTapListener(() => {});
    expect(() => subscription.remove()).not.toThrow();
  });
});

describe('when expo-notifications loads normally', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.doMock('expo-notifications', () => ({
      setNotificationHandler: jest.fn(),
      setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
      getPermissionsAsync: jest.fn().mockResolvedValue({ granted: true }),
      scheduleNotificationAsync: jest.fn().mockResolvedValue('id-1'),
      cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
      getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([{}, {}]),
      addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
      AndroidImportance: { HIGH: 4 },
      IosAuthorizationStatus: { PROVISIONAL: 3 },
      SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly' },
    }));
  });

  afterEach(() => {
    jest.dontMock('expo-notifications');
  });

  it('reports reminders as supported', () => {
    const notifications = loadModule();
    expect(notifications.NOTIFICATIONS_SUPPORTED).toBe(true);
  });

  it('uses a single daily trigger when every day is selected', async () => {
    const notifications = loadModule();
    const api = loadApi();
    const ids = await notifications.scheduleRecurring({
      title: 'Log your blood pressure',
      body: 'Tap to log it now.',
      time: '08:30',
      days: [0, 1, 2, 3, 4, 5, 6],
    });

    expect(ids).toEqual(['id-1']);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(api.scheduleNotificationAsync.mock.calls[0][0].trigger).toMatchObject({
      type: 'daily',
      hour: 8,
      minute: 30,
    });
  });

  it('schedules one weekly trigger per chosen day, converting to 1 = Sunday', async () => {
    const notifications = loadModule();
    const api = loadApi();
    // Our weekdays are 0 = Sunday; expo-notifications uses 1 = Sunday.
    await notifications.scheduleRecurring({
      title: 'Log your blood pressure',
      body: 'Tap to log it now.',
      time: '20:00',
      days: [0, 3],
    });

    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
    const weekdays = api.scheduleNotificationAsync.mock.calls.map(
      (call) => (call[0].trigger as { weekday: number }).weekday
    );
    expect(weekdays).toEqual([1, 4]);
  });
});
