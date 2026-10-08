import { useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

export type SparklineProps = {
  values: number[];
  width?: number;
  height?: number;
  color: string;
  dotColor?: string;
  /** Shades the area under the line with a fading wash of `color`. */
  filled?: boolean;
};

/** A bare trend line for dashboard cards — no axes, no labels, just the shape. */
export function Sparkline({ values, width = 76, height = 30, color, dotColor, filled = true }: SparklineProps) {
  const theme = useTheme();
  const gradientId = `spark-${useId().replace(/:/g, '')}`;
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padding = 4;
  const stepX = (width - padding * 2) / (values.length - 1);

  const points = values.map((value, index) => ({
    x: padding + index * stepX,
    y: padding + (1 - (value - min) / span) * (height - padding * 2),
  }));

  // A gentle curve through the points reads as a trend rather than jitter.
  let path = `M${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const point = points[i];
    const midX = (prev.x + point.x) / 2;
    path += ` C${midX.toFixed(2)} ${prev.y.toFixed(2)} ${midX.toFixed(2)} ${point.y.toFixed(2)} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  const area = `${path} L${last.x.toFixed(2)} ${height} L${points[0].x.toFixed(2)} ${height} Z`;

  return (
    <Svg width={width} height={height}>
      {filled ? (
        <>
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={0.28} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Path d={area} fill={`url(#${gradientId})`} />
        </>
      ) : null}
      <Path d={path} stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={last.x} cy={last.y} r={4.5} fill={dotColor ?? color} stroke={theme.card} strokeWidth={2} />
    </Svg>
  );
}
