/**
 * Wall-clock access.
 *
 * `Date.now()` is impure, and the React Compiler rightly rejects it during
 * render. Event handlers and effects genuinely do need the current instant, and
 * they read it through here so the intent is explicit: take the time now, on
 * purpose, outside render. Anything that *displays* elapsed time uses
 * `useNow()` instead, so it stays correct as the minutes pass.
 */
export function nowMs(): number {
  return Date.now();
}
