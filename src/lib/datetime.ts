/**
 * Date helpers. Timestamps are stored as epoch milliseconds so sorting is exact
 * and no timezone is baked into the data; "which day was this" is always
 * resolved in the device's local time at read time.
 */

export const DAY_MS = 86_400_000;

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function endOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function addDays(ts: number, days: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** Local-time YYYY-MM-DD, used to group readings into days. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  const month = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatLongDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(ts: number): string {
  return `${formatDate(ts)} · ${formatTime(ts)}`;
}

/** "Today", "Yesterday", "Tue" within the last week, else a short date. */
export function relativeDay(ts: number, now = Date.now()): string {
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / DAY_MS);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days > 1 && days < 7) return new Date(ts).toLocaleDateString(undefined, { weekday: 'long' });
  if (days === -1) return 'Tomorrow';
  return formatDate(ts);
}

/** "2 hours ago", "just now" — used for the freshness line on the dashboard. */
export function relativeTime(ts: number, now = Date.now()): string {
  const diff = now - ts;
  if (diff < 0) return relativeDay(ts, now);
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  const months = Math.floor(days / 30);
  return `${months} ${months === 1 ? 'month' : 'months'} ago`;
}

/** "Every day", "Weekdays", or "Mon, Wed, Fri" for a set of weekdays (0 = Sunday). */
export function describeDays(days: number[]): string {
  if (days.length >= 7) return 'Every day';
  const sorted = [...days].sort((a, b) => a - b);
  if (sorted.length === 5 && [1, 2, 3, 4, 5].every((day) => sorted.includes(day))) return 'Weekdays';
  if (sorted.length === 2 && sorted.includes(0) && sorted.includes(6)) return 'Weekends';
  if (sorted.length === 0) return 'Never';
  return sorted.map((day) => WEEKDAY_LABELS[day]).join(', ');
}

export type TimeOfDay = { hour: number; minute: number };

/** "08:30" -> { hour: 8, minute: 30 } */
export function parseTimeOfDay(value: string): TimeOfDay {
  const [h, m] = value.split(':');
  const hour = Number(h);
  const minute = Number(m);
  return {
    hour: Number.isFinite(hour) ? Math.min(23, Math.max(0, hour)) : 8,
    minute: Number.isFinite(minute) ? Math.min(59, Math.max(0, minute)) : 0,
  };
}

export function serializeTimeOfDay({ hour, minute }: TimeOfDay): string {
  return `${`${hour}`.padStart(2, '0')}:${`${minute}`.padStart(2, '0')}`;
}

export function formatTimeOfDay(value: string): string {
  const { hour, minute } = parseTimeOfDay(value);
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return formatTime(d.getTime());
}

/** Today at HH:MM, in local time. */
export function timeOfDayOn(dayTs: number, value: string): number {
  const { hour, minute } = parseTimeOfDay(value);
  const d = new Date(dayTs);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

export type RangeKey = '7d' | '30d' | '90d' | 'all';

export const RANGE_OPTIONS: { key: RangeKey; label: string }[] = [
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: '90d', label: '90 days' },
  { key: 'all', label: 'All' },
];

export function rangeStart(range: RangeKey, now = Date.now()): number {
  switch (range) {
    case '7d':
      return startOfDay(addDays(now, -6));
    case '30d':
      return startOfDay(addDays(now, -29));
    case '90d':
      return startOfDay(addDays(now, -89));
    case 'all':
      return 0;
  }
}

export function rangeLabel(range: RangeKey): string {
  return RANGE_OPTIONS.find((option) => option.key === range)?.label ?? '30 days';
}

/** Days in a range, used for "logged 12 of 30 days" style summaries. */
export function rangeDayCount(range: RangeKey, firstEntry: number | null, now = Date.now()): number {
  if (range !== 'all') {
    return { '7d': 7, '30d': 30, '90d': 90 }[range];
  }
  if (!firstEntry) return 1;
  return Math.max(1, Math.round((startOfDay(now) - startOfDay(firstEntry)) / DAY_MS) + 1);
}
