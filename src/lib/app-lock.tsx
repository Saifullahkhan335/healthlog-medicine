/**
 * Optional biometric lock.
 *
 * HealthLog does not invent its own PIN — it defers to the device's biometrics or
 * passcode, which is both stronger and one less secret for the user to manage.
 * The gate re-arms when the app has been in the background for a short while.
 */

import * as LocalAuthentication from 'expo-local-authentication';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { IconTile } from '@/components/ui/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Swatches, withAlpha } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import { nowMs } from '@/lib/clock';
import { useSettings } from '@/lib/settings';

/** Time in the background before the app asks for authentication again. */
const RELOCK_AFTER_MS = 45_000;

export type LockCapability = {
  available: boolean;
  /** True when a fingerprint or face is enrolled, as opposed to passcode only. */
  biometric: boolean;
  label: string;
};

export async function checkLockCapability(): Promise<LockCapability> {
  try {
    const hardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hardware || !enrolled) {
      return {
        available: false,
        biometric: false,
        label: 'Set up a passcode or biometrics on this device first',
      };
    }
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const hasFace = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const hasFinger = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    return {
      available: true,
      biometric: hasFace || hasFinger,
      label: hasFace ? 'Face recognition' : hasFinger ? 'Fingerprint' : 'Device passcode',
    };
  } catch {
    return { available: false, biometric: false, label: 'Not available on this device' };
  }
}

async function authenticate(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock HealthLog',
    cancelLabel: 'Cancel',
  });
  return result.success;
}

export function AppLockGate({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const theme = useTheme();
  const scheme = useScheme();
  const insets = useSafeAreaInsets();

  const enabled = settings.appLockEnabled;
  // `needsAuth` is the gate's own state; whether it actually blocks is derived from
  // the setting, so switching the lock off never leaves the user stuck behind it.
  const [needsAuth, setNeedsAuth] = useState(enabled);
  const [failed, setFailed] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const locked = enabled && needsAuth;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' || state === 'inactive') {
        backgroundedAt.current = nowMs();
        return;
      }
      if (state === 'active' && enabled && backgroundedAt.current) {
        if (nowMs() - backgroundedAt.current > RELOCK_AFTER_MS) setNeedsAuth(true);
        backgroundedAt.current = null;
      }
    });
    return () => subscription.remove();
  }, [enabled]);

  // Prompt as soon as the gate closes, including at launch.
  useEffect(() => {
    if (!locked) return;

    let cancelled = false;
    void (async () => {
      try {
        const ok = await authenticate();
        if (cancelled) return;
        setNeedsAuth(!ok);
        setFailed(!ok);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [locked]);

  const retry = useCallback(async () => {
    setFailed(false);
    try {
      if (await authenticate()) setNeedsAuth(false);
      else setFailed(true);
    } catch {
      setFailed(true);
    }
  }, []);

  if (!locked) return <>{children}</>;

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: theme.background,
          experimental_backgroundImage: `radial-gradient(circle at top, ${withAlpha(Swatches.teal[scheme], scheme === 'dark' ? 0.3 : 0.2)} 0%, ${withAlpha(Swatches.teal[scheme], 0)} 60%)`,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + Spacing.four,
        },
      ]}>
      <View style={styles.center}>
        <IconTile icon="lock" tone="teal" size={88} />
        <ThemedText type="title1" style={styles.centered}>
          HealthLog is Locked
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.centered}>
          Your readings, symptoms and medicines stay hidden until you unlock.
        </ThemedText>
        {failed ? (
          <ThemedText type="subheadline" weight="600" themeColor="high" style={styles.centered} accessibilityRole="alert">
            Could not verify it was you. Try again.
          </ThemedText>
        ) : null}
      </View>
      <Button label="Unlock" onPress={() => void retry()} icon="faceid" size="lg" full />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.three },
  centered: { textAlign: 'center' },
});
