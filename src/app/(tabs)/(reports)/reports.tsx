import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Segmented } from '@/components/ui/segmented';
import { SwitchRow } from '@/components/ui/switch-row';
import { Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { nowMs } from '@/lib/clock';
import {
  endOfDay,
  formatDate,
  RANGE_OPTIONS,
  rangeLabel,
  rangeStart,
  type RangeKey,
} from '@/lib/datetime';
import { haptics } from '@/lib/haptics';
import { METRICS, type MetricKey } from '@/lib/metrics';
import {
  buildCsv,
  buildReportHtml,
  collectReportData,
  DEFAULT_SECTIONS,
  type ReportSections,
} from '@/lib/report';
import { useSettings } from '@/lib/settings';
import { printHtml, shareCsv, sharePdf } from '@/lib/share';
import { FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

type Status =
  | { kind: 'idle' }
  | { kind: 'working'; label: string }
  | { kind: 'message'; text: string; ok: boolean };

type Preview = {
  metrics: { metric: MetricKey; count: number }[];
  symptoms: number;
  medications: number;
  questions: number;
};

const TONE = FEATURE_TONE.reports;

export default function ReportsScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const { settings, update } = useSettings();

  const [range, setRange] = useState<RangeKey>('30d');
  const [sections, setSections] = useState<ReportSections>(DEFAULT_SECTIONS);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [preview, setPreview] = useState<Preview | null>(null);

  const now = useNow();
  const from = rangeStart(range, now);
  const to = endOfDay(now);

  // The preview doubles as a sanity check: if this says "no readings", the PDF
  // will be empty too, and the user finds out before they send it to a doctor.
  const loadPreview = async () => {
    const data = await collectReportData(db, from, to, settings.units);
    setPreview({
      metrics: data.readingsByMetric.map((group) => ({ metric: group.metric, count: group.readings.length })),
      symptoms: data.symptoms.length,
      medications: data.medications.length,
      questions: data.questions.length,
    });
  };

  const run = async (
    label: string,
    action: (html: string, csv: string) => Promise<'shared' | 'unavailable' | 'failed'>
  ) => {
    setStatus({ kind: 'working', label });
    try {
      const data = await collectReportData(db, from, to, settings.units);
      const html = buildReportHtml(data, sections);
      const csv = buildCsv(data);
      const result = await action(html, csv);
      update({ lastExportAt: nowMs() });
      if (result === 'shared') haptics.success();
      setStatus({
        kind: 'message',
        ok: result === 'shared',
        text:
          result === 'shared'
            ? 'Done — the report left the app only where you sent it.'
            : result === 'unavailable'
              ? 'Sharing is not available on this device.'
              : 'That did not work. Please try again.',
      });
    } catch (error) {
      console.warn('[HealthLog] report failed', error);
      setStatus({ kind: 'message', ok: false, text: 'That did not work. Please try again.' });
    }
  };

  const toggle = (key: keyof ReportSections) =>
    setSections((current) => ({ ...current, [key]: !current[key] }));

  const busy = status.kind === 'working';
  const fileName = `healthlog-${rangeLabel(range).replace(/\s+/g, '')}.pdf`;

  return (
    <Screen tab glow={TONE}>
      <Card glow={TONE} style={styles.hero}>
        <IconTile icon="document" tone={TONE} size={56} />
        <View style={styles.heroText}>
          <ThemedText type="title3" weight="700">
            A summary for your doctor
          </ThemedText>
          <ThemedText type="subheadline" themeColor="textSecondary">
            Charts, averages, flagged readings, medications and your questions — on one clean,
            printable page.
          </ThemedText>
        </View>
      </Card>

      <Section title="Period" footer={periodLabel(range, from, to)}>
        <Segmented
          options={RANGE_OPTIONS}
          value={range}
          onChange={(value) => {
            setRange(value);
            setPreview(null);
            setStatus({ kind: 'idle' });
          }}
          accessibilityLabel="Report period"
        />
      </Section>

      <Section title="Include">
        <ListGroup>
          <SwitchRow
            icon="chart"
            tone="pink"
            label="Vitals and charts"
            value={sections.vitals}
            onValueChange={() => toggle('vitals')}
          />
          <SwitchRow
            icon="table"
            tone="purple"
            label="Every reading listed"
            description="Turn off for a shorter, summary-only report"
            value={sections.fullLog}
            onValueChange={() => toggle('fullLog')}
          />
          <SwitchRow
            icon="note"
            tone={FEATURE_TONE.symptoms}
            label="Symptoms"
            value={sections.symptoms}
            onValueChange={() => toggle('symptoms')}
          />
          <SwitchRow
            icon="pill"
            tone={FEATURE_TONE.medications}
            label="Medications and adherence"
            value={sections.medications}
            onValueChange={() => toggle('medications')}
          />
          <SwitchRow
            icon="questions"
            tone={FEATURE_TONE.prep}
            label="Questions for the visit"
            value={sections.questions}
            onValueChange={() => toggle('questions')}
          />
        </ListGroup>
      </Section>

      <Section
        title="What's in it"
        footer={preview ? undefined : 'See exactly how many entries fall in this period before you share anything.'}>
        {preview ? (
          <ListGroup>
            {preview.metrics.length === 0 ? (
              <ListRow icon="alert" tone="red" title="No readings in this period" subtitle="The report would be empty." />
            ) : null}
            {preview.metrics.map((item) => (
              <ListRow
                key={item.metric}
                icon={METRICS[item.metric].icon}
                tone={METRIC_TONE[item.metric]}
                title={METRICS[item.metric].label}
                value={`${item.count}`}
              />
            ))}
            <ListRow icon="note" tone={FEATURE_TONE.symptoms} title="Symptoms" value={`${preview.symptoms}`} />
            <ListRow icon="pill" tone={FEATURE_TONE.medications} title="Medications" value={`${preview.medications}`} />
            <ListRow icon="questions" tone={FEATURE_TONE.prep} title="Questions" value={`${preview.questions}`} />
            <ListRow icon="restore" title="Refresh" tinted onPress={() => void loadPreview()} />
          </ListGroup>
        ) : (
          <Button
            label="Check Contents"
            onPress={() => void loadPreview()}
            variant="tinted"
            icon="clipboard"
            full
          />
        )}
      </Section>

      <View style={styles.actions}>
        <Button
          label={busy ? status.label : 'Share PDF'}
          onPress={() => void run('Building PDF…', (html) => sharePdf(html, fileName))}
          icon="share"
          size="lg"
          tone={TONE}
          full
          loading={busy}
        />
        <Button
          label="Print or Save to Files"
          onPress={() => void run('Opening print…', (html) => printHtml(html))}
          variant="tinted"
          tone={TONE}
          icon="printer"
          full
          disabled={busy}
        />
        <Button
          label="Export Raw Data (CSV)"
          onPress={() => void run('Building CSV…', (_html, csv) => shareCsv(csv, 'healthlog-export.csv'))}
          variant="gray"
          icon="table"
          full
          disabled={busy}
        />
      </View>

      {status.kind === 'message' ? (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Icon
            name={status.ok ? 'checkCircle' : 'alert'}
            size={16}
            color={status.ok ? theme.normal : theme.high}
            weight="semibold"
          />
          <ThemedText type="footnote" themeColor="textSecondary" style={styles.flex}>
            {status.text}
          </ThemedText>
        </View>
      ) : null}

      <Disclaimer text="The report is generated on your device and is only sent where you choose to send it. It records home measurements you entered yourself — it is not a clinical document." />
    </Screen>
  );
}

/** "Sep 9 – Oct 8, 2026", with both years when the period crosses one. */
function periodLabel(range: RangeKey, from: number, to: number): string {
  const toYear = new Date(to).getFullYear();
  if (range === 'all') return `Everything you have logged, up to ${formatDate(to)}, ${toYear}`;
  const fromYear = new Date(from).getFullYear();
  return fromYear === toYear
    ? `${formatDate(from)} – ${formatDate(to)}, ${toYear}`
    : `${formatDate(from)}, ${fromYear} – ${formatDate(to)}, ${toYear}`;
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three, paddingVertical: Spacing.threeHalf },
  heroText: { flex: 1, gap: Spacing.one },
  actions: { gap: Spacing.twoHalf },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, paddingHorizontal: Spacing.three },
  flex: { flex: 1 },
});
