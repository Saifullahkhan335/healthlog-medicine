import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { PressableScale } from '@/components/ui/pressable-scale';
import { ThemedText } from '@/components/themed-text';
import { Spacing, Swatches, toneGradient, withAlpha, type Tone } from '@/constants/theme';
import { useScheme } from '@/hooks/use-theme';

export type QuickLogTileProps = {
  label: string;
  icon: IconName;
  tone: Tone;
  onPress: () => void;
};

/**
 * A glossy one-tap shortcut in the style of the Shortcuts app: the whole tile is
 * the colour, so each measure is recognisable before its label is read.
 */
export function QuickLogTile({ label, icon, tone, onPress }: QuickLogTileProps) {
  const scheme = useScheme();

  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Log ${label}`}
      style={[
        styles.tile,
        {
          backgroundColor: Swatches[tone].to,
          experimental_backgroundImage: toneGradient(tone, 155),
          boxShadow: scheme === 'light' ? `0 8px 18px ${withAlpha(Swatches[tone].to, 0.32)}` : undefined,
        },
      ]}>
      <View style={styles.top}>
        <View style={styles.glyph}>
          <Icon name={icon} size={19} color="#FFFFFF" weight="semibold" />
        </View>
        <View style={styles.plus}>
          <Icon name="plus" size={13} color="#FFFFFF" weight="bold" />
        </View>
      </View>
      <ThemedText type="subheadline" weight="700" color="#FFFFFF" numberOfLines={2}>
        {label}
      </ThemedText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 128,
    minHeight: 108,
    borderRadius: 24,
    borderCurve: 'continuous',
    padding: Spacing.twoHalf,
    justifyContent: 'space-between',
    gap: Spacing.twoHalf,
  },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  glyph: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  plus: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
});
