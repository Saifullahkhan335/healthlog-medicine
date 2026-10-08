import { Text, type TextProps, type TextStyle } from 'react-native';

import { Fonts, type ThemeColor } from '@/constants/theme';
import { useTextScale } from '@/lib/settings';
import { useTheme } from '@/hooks/use-theme';

/**
 * Apple's text styles (Large Title → Caption 2), plus rounded numeric styles in
 * the spirit of Health and Fitness, where every value is set in SF Rounded.
 */
export type TextType =
  | 'largeTitle'
  | 'title1'
  | 'title2'
  | 'title3'
  | 'headline'
  | 'body'
  | 'callout'
  | 'subheadline'
  | 'footnote'
  | 'caption'
  | 'caption2'
  | 'overline'
  | 'valueSmall'
  | 'value'
  | 'valueLarge'
  | 'valueHero';

type TypeStyle = Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight' | 'letterSpacing' | 'textTransform'> & {
  rounded?: boolean;
};

const TYPE_STYLES: Record<TextType, TypeStyle> = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.4 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: 0.35 },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600', letterSpacing: 0.38 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.41 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', letterSpacing: -0.41 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.32 },
  subheadline: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.24 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: '400', letterSpacing: 0.07 },
  /** Small-caps section labels, as in grouped Settings lists. */
  overline: { fontSize: 13, lineHeight: 18, fontWeight: '400', textTransform: 'uppercase', letterSpacing: -0.08 },
  valueSmall: { fontSize: 22, lineHeight: 26, fontWeight: '700', rounded: true },
  value: { fontSize: 34, lineHeight: 38, fontWeight: '700', rounded: true },
  valueLarge: { fontSize: 48, lineHeight: 52, fontWeight: '700', rounded: true },
  valueHero: { fontSize: 64, lineHeight: 70, fontWeight: '700', rounded: true },
};

export type ThemedTextProps = TextProps & {
  type?: TextType;
  themeColor?: ThemeColor;
  /** Overrides the colour with any value, e.g. a category tone. */
  color?: string;
  weight?: TextStyle['fontWeight'];
};

export function ThemedText({
  style,
  type = 'body',
  themeColor,
  color,
  weight,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();
  const scale = useTextScale();
  const base = TYPE_STYLES[type];

  return (
    <Text
      style={[
        {
          color: color ?? theme[themeColor ?? 'text'],
          fontSize: (base.fontSize ?? 17) * scale,
          lineHeight: (base.lineHeight ?? 22) * scale,
          fontWeight: weight ?? base.fontWeight,
          letterSpacing: base.letterSpacing,
          textTransform: base.textTransform,
        },
        base.rounded && { fontFamily: Fonts.rounded, fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}
