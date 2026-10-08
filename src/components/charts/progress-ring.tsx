import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Swatches, withAlpha, type Tone } from '@/constants/theme';
import { useScheme } from '@/hooks/use-theme';

export type RingSpec = {
  tone: Tone;
  /** 0–1; values above 1 are drawn as a full ring. */
  progress: number;
};

export type ProgressRingsProps = {
  rings: RingSpec[];
  size?: number;
  stroke?: number;
  gap?: number;
};

/**
 * Concentric progress rings in the Activity style: a glossy gradient arc over a
 * dim track of the same colour, with rounded caps. Outermost ring first.
 */
export function ProgressRings({ rings, size = 120, stroke = 14, gap = 3 }: ProgressRingsProps) {
  const scheme = useScheme();
  const center = size / 2;

  return (
    <Svg width={size} height={size}>
      <Defs>
        {rings.map((ring, index) => (
          <LinearGradient key={ring.tone} id={`ring-${index}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={Swatches[ring.tone].from} />
            <Stop offset="1" stopColor={Swatches[ring.tone].to} />
          </LinearGradient>
        ))}
      </Defs>
      {rings.map((ring, index) => {
        const radius = center - stroke / 2 - index * (stroke + gap);
        if (radius <= stroke / 2) return null;
        const circumference = 2 * Math.PI * radius;
        const progress = Math.max(0, Math.min(1, ring.progress));
        return [
          <Circle
            key={`track-${ring.tone}`}
            cx={center}
            cy={center}
            r={radius}
            stroke={withAlpha(Swatches[ring.tone][scheme], scheme === 'dark' ? 0.26 : 0.16)}
            strokeWidth={stroke}
            fill="none"
          />,
          progress > 0 ? (
            <Circle
              key={`arc-${ring.tone}`}
              cx={center}
              cy={center}
              r={radius}
              stroke={`url(#ring-${index})`}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${circumference * progress} ${circumference}`}
              fill="none"
              transform={`rotate(-90 ${center} ${center})`}
            />
          ) : null,
        ];
      })}
    </Svg>
  );
}
