import { SymbolView, type AnimationSpec, type SymbolWeight } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ICON_PATHS } from '@/lib/icon-paths';
import { ICONS, type IconName } from '@/lib/icons';

export type { IconName };

export type IconProps = {
  name: IconName;
  size?: number;
  color: ColorValue;
  /** Matches SF Symbol weights; on web it sets the stroke width. */
  weight?: SymbolWeight;
  /** iOS only: a one-shot symbol effect, e.g. a bounce when a dose is ticked off. */
  animation?: AnimationSpec;
};

const STROKE: Partial<Record<SymbolWeight, number>> = {
  light: 1.5,
  regular: 1.8,
  medium: 2,
  semibold: 2.2,
  bold: 2.5,
  heavy: 2.8,
};

/** Decorative glyph. Give the surrounding control its accessibility label. */
export function Icon({ name, size = 22, color, weight = 'medium', animation }: IconProps) {
  const def = ICONS[name];
  const svg = (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {ICON_PATHS[def.svg].map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={STROKE[weight] ?? 2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );

  if (process.env.EXPO_OS === 'web') return svg;

  return (
    <SymbolView
      name={{ ios: def.sf, android: def.md }}
      size={size}
      tintColor={color}
      weight={weight}
      animationSpec={animation}
      fallback={svg}
      importantForAccessibility="no"
      accessibilityElementsHidden
    />
  );
}
