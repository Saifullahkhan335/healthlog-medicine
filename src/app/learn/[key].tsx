import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Disclaimer } from '@/components/ui/disclaimer';
import { EmptyState } from '@/components/ui/empty-state';
import { IconTile } from '@/components/ui/icon-tile';
import { ListGroup } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { Spacing, withAlpha, type Tone } from '@/constants/theme';
import { useScheme, useTone } from '@/hooks/use-theme';
import { ARTICLES, getArticle } from '@/lib/learn';
import { isMetricKey, METRICS } from '@/lib/metrics';
import { titleCase } from '@/lib/text';
import { ARTICLE_TONES, FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

export default function LearnDetailScreen() {
  const params = useLocalSearchParams<{ key?: string }>();
  const router = useRouter();
  const key = params.key ?? '';

  if (isMetricKey(key)) {
    const def = METRICS[key];
    const tone = METRIC_TONE[key];
    return (
      <Screen
        glow={tone}
        footer={
          <Button
            label={`Log ${titleCase(def.label)}`}
            onPress={() => router.push(`/log/${key}`)}
            icon="plus"
            size="lg"
            tone={tone}
            full
          />
        }>
        <Stack.Screen options={{ title: def.label }} />

        <View style={styles.hero}>
          <IconTile icon={def.icon} tone={tone} size={72} shape="circle" />
          <ThemedText type="title1" style={styles.centered}>
            {def.label}
          </ThemedText>
          <ThemedText type="body" themeColor="textSecondary" style={styles.centered}>
            {def.learn.what}
          </ThemedText>
        </View>

        <Section title="Typical ranges" footer="General adult guidance — your doctor may set different targets.">
          <ListGroup inset="text">
            {def.learn.ranges.map((range) => (
              <View key={range.label} style={styles.rangeRow}>
                <ThemedText type="body" style={styles.rangeLabel}>
                  {range.label}
                </ThemedText>
                <ThemedText type="subheadline" weight="600" themeColor="textSecondary" style={styles.rangeValue}>
                  {range.value}
                </ThemedText>
              </View>
            ))}
          </ListGroup>
        </Section>

        <Section title="Taking a good reading" variant="large">
          <Card style={styles.tips}>
            {def.learn.tips.map((tip, index) => (
              <TipRow key={tip} index={index} tone={tone} text={tip} />
            ))}
          </Card>
        </Section>

        <Disclaimer variant="long" />
      </Screen>
    );
  }

  const article = getArticle(key);

  if (!article) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Learn' }} />
        <Card>
          <EmptyState icon="book" tone={FEATURE_TONE.learn} title="Not found" body="That article does not exist any more." />
          <Button label="Back to Learn" onPress={() => router.replace('/learn')} variant="tinted" />
        </Card>
      </Screen>
    );
  }

  const tone = ARTICLE_TONES[Math.max(0, ARTICLES.indexOf(article)) % ARTICLE_TONES.length];

  return (
    <Screen glow={tone}>
      <Stack.Screen options={{ title: article.title }} />

      <View style={styles.hero}>
        <IconTile icon={article.icon} tone={tone} size={72} shape="circle" />
        <ThemedText type="title1" style={styles.centered}>
          {article.title}
        </ThemedText>
        <ThemedText type="body" themeColor="textSecondary" style={styles.centered}>
          {article.summary}
        </ThemedText>
      </View>

      {article.sections.map((section) => (
        <Section key={section.heading} title={section.heading} variant="large">
          <Card>
            {section.body.map((paragraph) => (
              <ThemedText key={paragraph} type="body" style={styles.paragraph}>
                {paragraph}
              </ThemedText>
            ))}
          </Card>
        </Section>
      ))}

      <Disclaimer variant="long" />
    </Screen>
  );
}

function TipRow({ index, tone, text }: { index: number; tone: Tone; text: string }) {
  const accent = useTone(tone);
  const scheme = useScheme();
  return (
    <View style={styles.tipRow}>
      <View style={[styles.tipNumber, { backgroundColor: withAlpha(accent, scheme === 'dark' ? 0.24 : 0.14) }]}>
        <ThemedText type="footnote" weight="700" color={accent}>
          {index + 1}
        </ThemedText>
      </View>
      <ThemedText type="body" style={styles.flex}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: Spacing.two, paddingTop: Spacing.two, paddingHorizontal: Spacing.two },
  centered: { textAlign: 'center' },
  rangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
    minHeight: 52,
  },
  rangeLabel: { flex: 1 },
  rangeValue: { flex: 1, textAlign: 'right' },
  tips: { gap: Spacing.three },
  tipRow: { flexDirection: 'row', gap: Spacing.twoHalf, alignItems: 'flex-start' },
  tipNumber: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: -1 },
  flex: { flex: 1 },
  paragraph: { lineHeight: 24 },
});
