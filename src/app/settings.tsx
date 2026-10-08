import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Chip } from '@/components/ui/chip';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Segmented, type SegmentedOption } from '@/components/ui/segmented';
import { SwitchRow } from '@/components/ui/switch-row';
import { Spacing } from '@/constants/theme';
import { rescheduleAllMedications } from '@/data/med-reminders';
import { saveProfile, useProfile } from '@/data/profile';
import { rescheduleAllReminders } from '@/data/reminders';
import { useTheme } from '@/hooks/use-theme';
import { checkLockCapability, type LockCapability } from '@/lib/app-lock';
import {
  backupFilename,
  createBackupJson,
  localBackupInfo,
  parseBackup,
  pickBackupFile,
  restoreBackup,
  writeLocalBackup,
} from '@/lib/backup';
import { confirm } from '@/lib/confirm';
import { haptics } from '@/lib/haptics';
import { wipeAllData } from '@/lib/db';
import { formatDateTime } from '@/lib/datetime';
import { nowMs } from '@/lib/clock';
import { CONDITIONS } from '@/lib/conditions';
import { METRIC_ORDER, METRICS, type MetricKey } from '@/lib/metrics';
import { buildCsv, collectReportData } from '@/lib/report';
import { useSettings, useTextScale } from '@/lib/settings';
import { shareCsv, shareJson } from '@/lib/share';
import { FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

type BackupInfo = { exists: boolean; modifiedAt: number | null; size: number };

const NO_BACKUP: BackupInfo = { exists: false, modifiedAt: null, size: 0 };

function readBackupInfo(): BackupInfo {
  if (Platform.OS === 'web') return NO_BACKUP;
  try {
    return localBackupInfo();
  } catch {
    return NO_BACKUP;
  }
}

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const db = useSQLiteContext();
  const textScale = useTextScale();
  const { settings, update, reset } = useSettings();
  const { data: profile } = useProfile();

  // Null means "not edited yet", so the field follows the stored profile until the
  // user actually types — no syncing effect, no stale draft.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const name = nameDraft ?? profile?.name ?? '';

  const [lock, setLock] = useState<LockCapability | null>(null);
  const [backup, setBackup] = useState<BackupInfo>(readBackupInfo);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void checkLockCapability().then(setLock);
  }, []);

  const conditions = profile?.conditions ?? [];
  const tracked = profile?.tracked ?? [];

  const toggleCondition = (key: string) => {
    const next = conditions.includes(key)
      ? conditions.filter((c) => c !== key)
      : [...conditions, key];
    void saveProfile(db, { conditions: next });
  };

  const toggleMetric = (key: MetricKey) => {
    const next = tracked.includes(key) ? tracked.filter((m) => m !== key) : [...tracked, key];
    if (next.length === 0) return;
    haptics.selection();
    void saveProfile(db, { tracked: next });
  };

  const toggleAppLock = async (value: boolean) => {
    if (value && !lock?.available) {
      setStatus('Set up a fingerprint, face unlock or device passcode first, then try again.');
      return;
    }
    update({ appLockEnabled: value });
    setStatus(value ? 'App lock is on. HealthLog will ask to verify it is you.' : null);
  };

  const runBackup = async () => {
    setBusy(true);
    try {
      await writeLocalBackup(db);
      setBackup(readBackupInfo());
      setStatus('Backed up to this device. It is included in your device backup.');
    } catch (error) {
      console.warn('[HealthLog] backup failed', error);
      setStatus('Could not write the backup.');
    } finally {
      setBusy(false);
    }
  };

  const saveCopy = async () => {
    setBusy(true);
    try {
      const json = await createBackupJson(db);
      const result = await shareJson(json, backupFilename());
      setStatus(
        result === 'shared'
          ? 'Backup saved. Keep it somewhere you control.'
          : 'Sharing is not available on this device.'
      );
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    const ok = await confirm({
      title: 'Restore from a backup?',
      message: 'Everything currently in HealthLog is replaced by the contents of the file you pick.',
      confirmLabel: 'Choose file',
      destructive: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      const json = await pickBackupFile();
      if (!json) {
        setBusy(false);
        return;
      }
      await restoreBackup(db, parseBackup(json));
      await rescheduleAllReminders(db);
      await rescheduleAllMedications(db);
      setStatus('Restored. Your reminders were rebuilt from the backup.');
    } catch (error) {
      console.warn('[HealthLog] restore failed', error);
      setStatus(error instanceof Error ? error.message : 'Could not read that file.');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = async () => {
    setBusy(true);
    try {
      const data = await collectReportData(db, 0, nowMs(), settings.units);
      await shareCsv(buildCsv(data), 'healthlog-all-data.csv');
      update({ lastExportAt: nowMs() });
    } finally {
      setBusy(false);
    }
  };

  const deleteEverything = async () => {
    const ok = await confirm({
      title: 'Delete all your data?',
      message:
        'Every reading, symptom, medication and reminder is removed from this device. This cannot be undone — export or back up first if you want a copy.',
      confirmLabel: 'Delete everything',
      destructive: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      await rescheduleAllReminders(db);
      await wipeAllData(db);
      await rescheduleAllMedications(db);
      reset();
      setStatus('All data deleted.');
    } catch (error) {
      console.warn('[HealthLog] delete failed', error);
      setStatus('Could not delete the data.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Section title="Profile" footer="Your name and conditions appear on the reports you share.">
        <ListGroup inset="text">
          <View style={styles.inlineRow}>
            <ThemedText type="body" style={styles.inlineLabel}>
              Name
            </ThemedText>
            <TextInput
              value={name}
              onChangeText={setNameDraft}
              onEndEditing={() => void saveProfile(db, { name: name.trim() || 'Me' })}
              placeholder="Me"
              placeholderTextColor={theme.textTertiary}
              selectionColor={theme.tint}
              autoCapitalize="words"
              returnKeyType="done"
              accessibilityLabel="Name"
              style={[styles.inlineInput, { color: theme.text, fontSize: 17 * textScale }]}
            />
          </View>
        </ListGroup>
        <View style={styles.chips}>
          {CONDITIONS.map((condition) => (
            <Chip
              key={condition.key}
              label={condition.label}
              selected={conditions.includes(condition.key)}
              onPress={() => toggleCondition(condition.key)}
            />
          ))}
        </View>
      </Section>

      <Section title="On your dashboard" footer="These measures get quick-log tiles and cards on Today.">
        <ListGroup>
          {METRIC_ORDER.map((metric) => {
            const on = tracked.includes(metric);
            return (
              <ListRow
                key={metric}
                icon={METRICS[metric].icon}
                tone={METRIC_TONE[metric]}
                title={METRICS[metric].label}
                onPress={() => toggleMetric(metric)}
                showChevron={false}
                accessibilityLabel={`${METRICS[metric].label}, ${on ? 'shown' : 'hidden'}`}
                right={on ? <Icon name="check" size={17} color={theme.tint} weight="bold" /> : undefined}
              />
            );
          })}
        </ListGroup>
      </Section>

      <Section title="Units" footer="Changing these never alters your stored readings.">
        <ListGroup inset="text">
          <UnitRow
            label="Blood sugar"
            options={[
              { key: 'mg/dL', label: 'mg/dL' },
              { key: 'mmol/L', label: 'mmol/L' },
            ]}
            value={settings.units.glucose}
            onChange={(value) => update({ units: { ...settings.units, glucose: value } })}
          />
          <UnitRow
            label="Weight"
            options={[
              { key: 'kg', label: 'kg' },
              { key: 'lb', label: 'lb' },
            ]}
            value={settings.units.weight}
            onChange={(value) => update({ units: { ...settings.units, weight: value } })}
          />
          <UnitRow
            label="Temperature"
            options={[
              { key: 'C', label: '°C' },
              { key: 'F', label: '°F' },
            ]}
            value={settings.units.temp}
            onChange={(value) => update({ units: { ...settings.units, temp: value } })}
          />
        </ListGroup>
      </Section>

      <Section title="Reading and access">
        <ListGroup>
          <SwitchRow
            icon="textSize"
            tone="blue"
            label="Larger text"
            description="On top of your system text size"
            value={settings.largeText}
            onValueChange={(value) => update({ largeText: value })}
          />
          <SwitchRow
            icon="faceid"
            tone="green"
            label="Lock HealthLog"
            description={
              lock?.available
                ? `Require ${lock.label.toLowerCase()} to open`
                : (lock?.label ?? 'Checking this device…')
            }
            value={settings.appLockEnabled}
            onValueChange={(value) => void toggleAppLock(value)}
            disabled={!lock?.available}
          />
        </ListGroup>
      </Section>

      <Section
        title="Backup"
        footer={
          backup.exists && backup.modifiedAt
            ? `Last backup on this device: ${formatDateTime(backup.modifiedAt)}`
            : 'No backup on this device yet.'
        }>
        <ListGroup>
          <ListRow
            icon="backup"
            tone="green"
            title="Back Up Now"
            subtitle="Saved in the app's storage, which your device backup includes"
            onPress={() => void runBackup()}
            showChevron={false}
          />
          <ListRow
            icon="share"
            tone="blue"
            title="Save a Copy Elsewhere"
            subtitle="Files, Drive, email — wherever you keep things"
            onPress={() => void saveCopy()}
            showChevron={false}
          />
          <ListRow
            icon="restore"
            tone="orange"
            title="Restore from a Backup"
            subtitle="Replaces everything currently in the app"
            onPress={() => void restore()}
            showChevron={false}
          />
        </ListGroup>
      </Section>

      <Section title="Your data">
        <ListGroup>
          <ListRow
            icon="table"
            tone={FEATURE_TONE.reports}
            title="Export Everything as CSV"
            subtitle="Opens in any spreadsheet"
            onPress={() => void exportCsv()}
            showChevron={false}
          />
          <ListRow
            icon="hand"
            tone={FEATURE_TONE.privacy}
            title="Where Your Data Lives"
            subtitle="What is stored, and what never leaves the device"
            onPress={() => router.push('/learn/privacy')}
          />
        </ListGroup>
      </Section>

      <ListGroup inset="none">
        <ListRow title="Delete All My Data" centered destructive onPress={() => void deleteEverything()} />
      </ListGroup>

      {status || busy ? (
        <View style={styles.status} accessibilityLiveRegion="polite">
          {busy ? <ActivityIndicator size="small" /> : <Icon name="info" size={15} color={theme.textSecondary} weight="semibold" />}
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.flex}>
            {busy ? 'Working…' : status}
          </ThemedText>
        </View>
      ) : null}

      <Disclaimer variant="long" />

      <ThemedText type="footnote" themeColor="textTertiary" style={styles.version}>
        HealthLog {Constants.expoConfig?.version ?? '1.0.0'}
      </ThemedText>
    </Screen>
  );
}

function UnitRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.inlineRow}>
      <ThemedText type="body" style={styles.flex}>
        {label}
      </ThemedText>
      <View style={styles.unitControl}>
        <Segmented size="sm" options={options} value={value} onChange={onChange} accessibilityLabel={`${label} unit`} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.oneHalf,
  },
  inlineLabel: { width: 72 },
  inlineInput: { flex: 1, textAlign: 'right', paddingVertical: Spacing.two },
  unitControl: { width: 150 },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  flex: { flex: 1 },
  version: { textAlign: 'center' },
});
