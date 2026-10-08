import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { IconTile } from '@/components/ui/icon-tile';
import { PressableScale } from '@/components/ui/pressable-scale';
import { Spacing, Swatches, toneGradient } from '@/constants/theme';
import type { DoseSlot } from '@/data/medications';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { formatTimeOfDay } from '@/lib/datetime';
import { haptics } from '@/lib/haptics';
import { FEATURE_TONE } from '@/lib/tones';

export type DoseRowProps = {
  slot: DoseSlot;
  onTaken: () => void;
  onSkipped: () => void;
  onUndo: () => void;
};

const TONE = FEATURE_TONE.medications;

export function DoseRow({ slot, onTaken, onSkipped, onUndo }: DoseRowProps) {
  const theme = useTheme();
  const now = useNow();
  const overdue = slot.status === 'pending' && slot.dueAt <= now;
  const time = formatTimeOfDay(slot.slot);
  const name = slot.medication.name;

  return (
    <View style={styles.row}>
      <IconTile icon="pill" tone={slot.status === 'skipped' ? 'gray' : TONE} size={38} shape="circle" />

      <View style={styles.labels}>
        <ThemedText type="headline" numberOfLines={1}>
          {name}
        </ThemedText>
        <ThemedText type="footnote" themeColor="textSecondary" numberOfLines={1}>
          {[time, slot.medication.dose].filter(Boolean).join('  ·  ')}
        </ThemedText>
        {overdue ? (
          <ThemedText type="footnote" weight="600" themeColor="high">
            Due now
          </ThemedText>
        ) : null}
      </View>

      {slot.status === 'pending' ? (
        <View style={styles.actions}>
          <PressableScale
            onPress={() => {
              haptics.selection();
              onSkipped();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Skip ${name} at ${time}`}
            scaleTo={0.9}
            style={[styles.skip, { backgroundColor: theme.fill }]}>
            <Icon name="skip" size={15} color={theme.textSecondary} weight="bold" />
          </PressableScale>
          <PressableScale
            onPress={() => {
              haptics.success();
              onTaken();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${name} at ${time} as taken`}
            scaleTo={0.92}
            style={[
              styles.take,
              { backgroundColor: Swatches[TONE].to, experimental_backgroundImage: toneGradient(TONE, 180) },
            ]}>
            <Icon name="check" size={14} color="#FFFFFF" weight="bold" />
            <ThemedText type="subheadline" weight="700" color="#FFFFFF">
              Take
            </ThemedText>
          </PressableScale>
        </View>
      ) : (
        <Pressable
          onPress={onUndo}
          accessibilityRole="button"
          accessibilityLabel={`${slot.status === 'taken' ? 'Taken' : 'Skipped'}. Tap to undo.`}
          hitSlop={8}
          style={({ pressed }) => [
            styles.status,
            { backgroundColor: slot.status === 'taken' ? theme.normalSoft : theme.fill },
            pressed && styles.pressed,
          ]}>
          <Icon
            name={slot.status === 'taken' ? 'checkCircle' : 'skip'}
            size={15}
            color={slot.status === 'taken' ? theme.normal : theme.textSecondary}
            weight="bold"
            animation={slot.status === 'taken' ? { effect: { type: 'bounce' } } : undefined}
          />
          <ThemedText
            type="subheadline"
            weight="600"
            themeColor={slot.status === 'taken' ? 'normal' : 'textSecondary'}>
            {slot.status === 'taken' ? 'Taken' : 'Skipped'}
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.twoHalf,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.twoHalf,
    minHeight: 64,
  },
  labels: { flex: 1, gap: 1 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  skip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  take: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    height: 38,
    paddingHorizontal: Spacing.twoHalf + 2,
    borderRadius: 19,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.twoHalf,
    height: 34,
    borderRadius: 17,
  },
  pressed: { opacity: 0.6 },
});
