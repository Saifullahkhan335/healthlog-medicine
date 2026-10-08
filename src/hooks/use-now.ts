import { useEffect, useState } from 'react';

/**
 * The current time as render-safe state, refreshed on an interval.
 *
 * Reading the clock directly in render would make a component impure and would
 * also freeze every "2 hours ago" label at whatever it said when the screen
 * mounted. This keeps both honest.
 */
export function useNow(refreshMs = 60_000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), refreshMs);
    return () => clearInterval(id);
  }, [refreshMs]);

  return now;
}
