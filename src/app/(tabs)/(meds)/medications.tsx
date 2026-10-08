import { Stack, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { DoseRow } from '@/components/home/dose-row';
import { AdherenceCard } from '@/components/medications/adherence-card';
import { HeaderIconButton } from '@/components/navigation/stack-options';
import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { EmptyState } from '@/components/ui/empty-state';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import {
  clearDoseStatus,
  setDoseStatus,
  useAdherence,
  useDoseSlots,
  useMedications,
  type DoseSlot,
} from '@/data/medications';
import { useNow } from '@/hooks/use-now';
import { addDays, describeDays, endOfDay, formatTimeOfDay, startOfDay } from '@/lib/datetime';
import { doseCounts } from '@/lib/schedule';
import { FEATURE_TONE } from '@/lib/tones';

const TONE = FEATURE_TONE.medications;

export default function MedicationsScreen() {
  const router = useRouter();
  const db = useSQLiteContext();
  const now = useNow();

  const { data: medications } = useMedications();
  const { data: slots } = useDoseSlots(now);
  // Day-aligned bounds keep the query key stable, so the clock ticking does not
  // trigger a refetch every minute.
  const { data: adherence } = useAdherence(startOfDay(addDays(now, -29)), endOfDay(now));

  const list = medications ?? [];
  const today = slots ?? [];
  const counts = doseCounts(today, now);
  const addMedication = () => router.push('/medication/edit');

  const markDose = (slot: DoseSlot, status: 'taken' | 'skipped') =>
    void setDoseStatus(db, { medicationId: slot.medication.id, slot: slot.slot, dueAt: slot.dueAt }, status);

  return (
    <Screen tab glow={TONE}>
      <Stack.Screen
        options={{
          headerRight: () => <HeaderIconButton icon="plus" label="Add a medication" onPress={addMedication} />,
        }}
      />

      {medications === undefined ? null : list.length === 0 ? (
        <Card>
          <EmptyState
            icon="pill"
            tone={TONE}
            title="No medications yet"
            body="Add what you take and when. HealthLog reminds you at each dose and keeps a record you can share."
            actionLabel="Add Medication"
            onAction={addMedication}
          />
        </Card>
      ) : (
        <>
          {today.length > 0 ? (
            <Section
              title="Today"
              variant="large"
              footer={`${counts.taken} taken · ${counts.skipped} skipped · ${counts.due + counts.upcoming} to go`}>
              <ListGroup inset="none">
                {today.map((slot) => (
                  <DoseRow
                    key={`${slot.medication.id}-${slot.dueAt}`}
                    slot={slot}
                    onTaken={() => markDose(slot, 'taken')}
                    onSkipped={() => markDose(slot, 'skipped')}
                    onUndo={() =>
                      void clearDoseStatus(db, { medicationId: slot.medication.id, dueAt: slot.dueAt })
                    }
                  />
                ))}
              </ListGroup>
            </Section>
          ) : (
            <Card glow={TONE}>
              <ThemedText type="headline">Nothing scheduled today</ThemedText>
              <ThemedText type="subheadline" themeColor="textSecondary">
                Your medications are set for other days of the week.
              </ThemedText>
            </Card>
          )}

          {adherence && adherence.scheduled > 0 ? (
            <Section title="Last 30 Days" variant="large">
              <AdherenceCard
                rate={adherence.rate}
                taken={adherence.taken}
                skipped={adherence.skipped}
                missed={adherence.missed}
              />
            </Section>
          ) : null}

          <Section title="Your Medications" variant="large" footer="Tap a medication to change its dose, times or reminders.">
            <ListGroup>
              {list.map((medication) => (
                <ListRow
                  key={medication.id}
                  icon="pill"
                  tone={TONE}
                  title={[medication.name, medication.dose].filter(Boolean).join(' · ')}
                  subtitle={[
                    medication.times.length
                      ? medication.times.map((time) => formatTimeOfDay(time)).join(', ')
                      : 'No times set',
                    describeDays(medication.days),
                    medication.remindersEnabled ? null : 'Reminders off',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  onPress={() => router.push(`/medication/edit?id=${medication.id}`)}
                />
              ))}
              <ListRow icon="plus" title="Add Medication" tinted onPress={addMedication} />
            </ListGroup>
          </Section>
        </>
      )}

      <Disclaimer text="HealthLog tracks what you have taken — it does not check for drug interactions or change your prescription. Always follow your prescriber's instructions." />
    </Screen>
  );
}
