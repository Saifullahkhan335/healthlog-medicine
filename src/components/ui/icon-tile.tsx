import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { toneGradient, Swatches, type Tone } from '@/constants/theme';

export type IconTileProps = {
  icon: IconName;
  tone: Tone;
  /** Edge length in points. Settings rows use 30, cards 36–44, heroes 64+. */
  size?: number;
  shape?: 'rounded' | 'circle';
  style?: StyleProp<ViewStyle>;
};

/**
 * A white glyph on a glossy colour tile — the iOS Settings / Health category
 * mark. The tile carries the colour so the glyph can stay crisp and white.
 */
export function IconTile({ icon, tone, size = 30, shape = 'rounded', style }: IconTileProps) {
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: shape === 'circle' ? size / 2 : size * 0.26,
          borderCurve: 'continuous',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: Swatches[tone].to,
          experimental_backgroundImage: toneGradient(tone),
        },
        style,
      ]}>
      <Icon name={icon} size={Math.round(size * 0.56)} color="#FFFFFF" weight="semibold" />
    </View>
  );
}
