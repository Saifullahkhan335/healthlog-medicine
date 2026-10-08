import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import type { IconName } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { ThemedText } from '@/components/themed-text';
import { Spacing, type Tone } from '@/constants/theme';

export type EmptyStateProps = {
  icon: IconName;
  tone?: Tone;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon, tone = 'teal', title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <IconTile icon={icon} tone={tone} size={64} style={styles.tile} />
      <ThemedText type="title3" weight="700" style={styles.centered}>
        {title}
      </ThemedText>
      <ThemedText type="subheadline" themeColor="textSecondary" style={styles.centered}>
        {body}
      </ThemedText>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} tone={tone} icon="plus" style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.three,
  },
  tile: { marginBottom: Spacing.two },
  centered: { textAlign: 'center' },
  action: { marginTop: Spacing.two },
});
