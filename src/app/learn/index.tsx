import { useRouter } from 'expo-router';

import { Disclaimer } from '@/components/ui/disclaimer';
import { ListGroup, ListRow } from '@/components/ui/list-row';
import { Screen } from '@/components/ui/screen';
import { Section } from '@/components/ui/section';
import { useProfile } from '@/data/profile';
import { ARTICLES } from '@/lib/learn';
import { METRIC_ORDER, METRICS } from '@/lib/metrics';
import { ARTICLE_TONES, FEATURE_TONE, METRIC_TONE } from '@/lib/tones';

export default function LearnScreen() {
  const router = useRouter();
  const { data: profile } = useProfile();
  const tracked = profile?.tracked ?? [];

  const ordered = [
    ...METRIC_ORDER.filter((metric) => tracked.includes(metric)),
    ...METRIC_ORDER.filter((metric) => !tracked.includes(metric)),
  ];

  return (
    <Screen glow={FEATURE_TONE.learn}>
      <Section
        title="Your Measures"
        variant="large"
        footer="What each measure is, how to take it well, and the ranges your clinician may talk about.">
        <ListGroup>
          {ordered.map((metric) => (
            <ListRow
              key={metric}
              icon={METRICS[metric].icon}
              tone={METRIC_TONE[metric]}
              title={METRICS[metric].label}
              subtitle={METRICS[metric].blurb}
              onPress={() => router.push(`/learn/${metric}`)}
            />
          ))}
        </ListGroup>
      </Section>

      <Section title="Using HealthLog Well" variant="large">
        <ListGroup>
          {ARTICLES.map((article, index) => (
            <ListRow
              key={article.key}
              icon={article.icon}
              tone={ARTICLE_TONES[index % ARTICLE_TONES.length]}
              title={article.title}
              subtitle={article.summary}
              onPress={() => router.push(`/learn/${article.key}`)}
            />
          ))}
        </ListGroup>
      </Section>

      <Disclaimer variant="long" />
    </Screen>
  );
}
