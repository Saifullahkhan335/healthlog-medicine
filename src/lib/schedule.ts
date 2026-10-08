/**
 * Works out what is coming next — the soonest reminder and the next dose due —
 * so the dashboard can answer "what should I do now?" without the user hunting.
 */

import type { DoseSlot } from '@/data/medications';
import type { Reminder } from '@/data/reminders';
import { addDays, startOfDay, timeOfDayOn } from '@/lib/datetime';

/** The next time this reminder will fire, searching up to a week ahead. */
export function nextReminderAt(reminder: Reminder, now = Date.now()): number | null {
  if (!reminder.enabled || reminder.days.length === 0) return null;

  for (let offset = 0; offset <= 7; offset += 1) {
    const day = addDays(startOfDay(now), offset);
    const weekday = new Date(day).getDay();
    if (!reminder.days.includes(weekday)) continue;
    const at = timeOfDayOn(day, reminder.time);
    if (at > now) return at;
  }
  return null;
}

export type NextReminder = { reminder: Reminder; at: number };

export function nextReminder(reminders: Reminder[], now = Date.now()): NextReminder | null {
  let soonest: NextReminder | null = null;
  for (const reminder of reminders) {
    const at = nextReminderAt(reminder, now);
    if (at === null) continue;
    if (!soonest || at < soonest.at) soonest = { reminder, at };
  }
  return soonest;
}

/** The dose the user should deal with next: the oldest unlogged one, else the next upcoming. */
export function nextDose(slots: DoseSlot[], now = Date.now()): DoseSlot | null {
  const pending = slots.filter((slot) => slot.status === 'pending');
  const overdue = pending.filter((slot) => slot.dueAt <= now);
  if (overdue.length > 0) return overdue[0];
  return pending.find((slot) => slot.dueAt > now) ?? null;
}

export function doseCounts(slots: DoseSlot[], now = Date.now()) {
  return {
    total: slots.length,
    taken: slots.filter((slot) => slot.status === 'taken').length,
    skipped: slots.filter((slot) => slot.status === 'skipped').length,
    due: slots.filter((slot) => slot.status === 'pending' && slot.dueAt <= now).length,
    upcoming: slots.filter((slot) => slot.status === 'pending' && slot.dueAt > now).length,
  };
}
