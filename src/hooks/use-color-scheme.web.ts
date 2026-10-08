import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

const noopSubscribe = () => () => {};

/**
 * Static web export renders on the server, where the colour scheme is unknown.
 * `useSyncExternalStore` gives us a different value on the server ('light') and
 * on the client without a render-phase state update, so hydration stays clean.
 */
export function useColorScheme() {
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
  const colorScheme = useRNColorScheme();

  return hydrated ? colorScheme : 'light';
}
