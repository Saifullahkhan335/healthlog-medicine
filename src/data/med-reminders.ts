import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getMedication,
  listMedications,
  setMedicationNotificationIds,
  type Medication,
} from '@/data/medications';
import {
  cancelNotifications,
  requestNotificationPermission,
  scheduleRecurring,
} from '@/lib/notifications';

function doseBody(medication: Medication): string {
  return medication.dose
    ? `${medication.dose} — tap to mark it taken.`
    : 'Tap to mark it taken.';
}

/** Rebuilds the notifications for one medication from its current schedule. */
export async function syncMedicationNotifications(
  db: SQLiteDatabase,
  medicationId: number
): Promise<void> {
  const medication = await getMedication(db, medicationId);
  if (!medication) return;

  await cancelNotifications(medication.notificationIds);

  if (!medication.remindersEnabled || medication.archived || medication.times.length === 0) {
    await setMedicationNotificationIds(db, medicationId, []);
    return;
  }

  await requestNotificationPermission();

  const ids: string[] = [];
  for (const time of medication.times) {
    const scheduled = await scheduleRecurring({
      title: `Time for ${medication.name}`,
      body: doseBody(medication),
      url: '/medications',
      time,
      days: medication.days,
    });
    ids.push(...scheduled);
  }

  await setMedicationNotificationIds(db, medicationId, ids);
}

export async function cancelMedicationNotifications(
  db: SQLiteDatabase,
  medicationId: number
): Promise<void> {
  const medication = await getMedication(db, medicationId);
  if (!medication) return;
  await cancelNotifications(medication.notificationIds);
  await setMedicationNotificationIds(db, medicationId, []);
}

export async function rescheduleAllMedications(db: SQLiteDatabase): Promise<void> {
  const medications = await listMedications(db, { includeArchived: true });
  for (const medication of medications) {
    await syncMedicationNotifications(db, medication.id);
  }
}
