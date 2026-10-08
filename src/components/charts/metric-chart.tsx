import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Fonts, MaxContentWidth, Spacing, Swatches, VIVID, type Tone } from '@/constants/theme';
import { useScheme, useTheme } from '@/hooks/use-theme';
import type { Reading } from '@/data/readings';
import { formatDate } from '@/lib/datetime';
import {
  bandsFor,
  decimalsFor,
  displayUnit,
  levelFromBands,
  METRICS,
  toDisplay,
  type FieldKey,
  type MetricKey,
  type RangeLevel,
  type UnitPrefs,
} from '@/lib/metrics';
import { chronological } from '@/lib/stats';

const PADDING = { top: 14, right: 40, bottom: 26, left: 4 };

type Point = { x: number; y: number; level: RangeLevel | null };

type Series = { field: FieldKey; label: string; color: string; points: Point[] };

type BandRect = { from: number; to: number; level: RangeLevel };

export type MetricChartProps = {
  readings: Reading[];
  metric: MetricKey;
  prefs: UnitPrefs;
  height?: number;
  /**
   * Context whose reference bands should be shaded. Pass null to hide the bands —
   * used for blood sugar when readings from several contexts are mixed together,
   * where one set of targets would be misleading.
   */
  bandContext?: string | null;
  /** The measure's category colour; the line and its wash use it. */
  tone?: Tone;
};

/**
 * A line chart with the reference ranges shaded behind the data, so a reading is
 * read against its target rather than in isolation. Points are coloured by the
 * band each individual reading falls in.
 */
export function MetricChart({
  readings,
  metric,
  prefs,
  height = 220,
  bandContext,
  tone = 'teal',
}: MetricChartProps) {
  const theme = useTheme();
  const scheme = useScheme();
  const { width: screenWidth } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  // Screen gutters plus the card's own padding, matching `Screen` and `Card`.
  const fallbackWidth = Math.min(MaxContentWidth, screenWidth) - Spacing.three * 4;
  const secondTone: Tone = tone === 'indigo' ? 'purple' : 'indigo';
  const width = measured || Math.max(0, fallbackWidth);

  const def = METRICS[metric];
  const ordered = chronological(readings);
  const decimals = decimalsFor(metric, prefs);

  // Two distinct hues, so each series' shaded target band is clearly its own.
  const seriesColors = [Swatches[tone][scheme], Swatches[secondTone][scheme]];
  const series: Series[] = def.chartFields.map((field, index) => {
    const fieldDef = def.fields.find((f) => f.key === field);
    const points: Point[] = [];
    for (const reading of ordered) {
      const raw = field === 'v1' ? reading.v1 : field === 'v2' ? reading.v2 : reading.v3;
      if (typeof raw !== 'number' || !Number.isFinite(raw)) continue;
      const bands = bandsFor(metric, field, reading.context);
      points.push({
        x: reading.takenAt,
        y: toDisplay(metric, raw, prefs),
        level: bands ? levelFromBands(bands, raw) : null,
      });
    }
    return {
      field,
      label: fieldDef?.shortLabel ?? field,
      color: seriesColors[index] ?? seriesColors[0],
      points,
    };
  });

  const allValues = series.flatMap((s) => s.points.map((p) => p.y));

  if (allValues.length === 0) {
    return (
      <View style={[styles.placeholder, { height, borderColor: theme.separator }]}>
        <ThemedText type="footnote" themeColor="textSecondary">
          No readings in this range yet.
        </ThemedText>
      </View>
    );
  }

  // Bands to shade. One series shows the full ladder; two series (blood pressure)
  // would overlap confusingly, so only each one's in-range zone is shaded.
  const bandRects: { rects: BandRect[]; color: (level: RangeLevel) => string }[] = [];
  if (bandContext !== null) {
    if (series.length === 1) {
      const bands = bandsFor(metric, series[0].field, bandContext);
      if (bands) {
        bandRects.push({
          rects: toRects(bands, metric, prefs),
          color: (level) => theme[VIVID[level]],
        });
      }
    } else {
      for (const s of series) {
        const bands = bandsFor(metric, s.field, bandContext);
        if (!bands) continue;
        const normal = toRects(bands, metric, prefs).filter((rect) => rect.level === 'normal');
        bandRects.push({ rects: normal, color: () => s.color });
      }
    }
  }

  const bandEdges = bandRects
    .flatMap((group) => group.rects.flatMap((rect) => [rect.from, rect.to]))
    .filter((value) => Number.isFinite(value));

  const dataMin = Math.min(...allValues);
  const dataMax = Math.max(...allValues);
  // Include nearby band edges so the in-range zone is visible even when every
  // reading sits well above or below it.
  const nearbyEdges = bandEdges.filter(
    (edge) => edge >= dataMin - (dataMax - dataMin || 10) && edge <= dataMax + (dataMax - dataMin || 10)
  );
  const span = Math.max(dataMax, ...nearbyEdges) - Math.min(dataMin, ...nearbyEdges);
  const pad = span === 0 ? Math.max(1, Math.abs(dataMax) * 0.05) : span * 0.12;
  const yMin = Math.min(dataMin, ...nearbyEdges) - pad;
  const yMax = Math.max(dataMax, ...nearbyEdges) + pad;

  const xs = series.flatMap((s) => s.points.map((p) => p.x));
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);

  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right);
  const plotHeight = height - PADDING.top - PADDING.bottom;

  const scaleX = (x: number) =>
    PADDING.left + (xMax === xMin ? plotWidth / 2 : ((x - xMin) / (xMax - xMin)) * plotWidth);
  const scaleY = (y: number) =>
    PADDING.top + (yMax === yMin ? plotHeight / 2 : (1 - (y - yMin) / (yMax - yMin)) * plotHeight);

  const yTicks = [yMin + (yMax - yMin) * 0.05, (yMin + yMax) / 2, yMax - (yMax - yMin) * 0.05];

  return (
    <View style={styles.wrap} onLayout={(event: LayoutChangeEvent) => setMeasured(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          {bandRects.map((group, groupIndex) =>
            group.rects.map((rect) => {
              const top = scaleY(Math.min(rect.to, yMax));
              const bottom = scaleY(Math.max(rect.from, yMin));
              if (bottom <= PADDING.top || top >= PADDING.top + plotHeight) return null;
              return (
                <Rect
                  key={`${groupIndex}-${rect.level}-${rect.from}`}
                  x={PADDING.left}
                  y={Math.max(PADDING.top, top)}
                  width={plotWidth}
                  height={Math.max(0, Math.min(PADDING.top + plotHeight, bottom) - Math.max(PADDING.top, top))}
                  fill={group.color(rect.level)}
                  opacity={rect.level === 'normal' ? 0.12 : 0.06}
                />
              );
            })
          )}

          {yTicks.map((tick) => (
            <G key={`tick-${tick}`}>
              <Line
                x1={PADDING.left}
                x2={PADDING.left + plotWidth}
                y1={scaleY(tick)}
                y2={scaleY(tick)}
                stroke={theme.separator}
                strokeWidth={0.75}
                strokeDasharray="2 4"
              />
              <SvgText
                x={PADDING.left + plotWidth + 8}
                y={scaleY(tick) + 4}
                fill={theme.textSecondary}
                fontSize={11}
                fontWeight="500"
                fontFamily={Fonts.rounded}
                textAnchor="start">
                {tick.toFixed(decimals)}
              </SvgText>
            </G>
          ))}

          <Defs>
            <LinearGradient id="chart-wash" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={seriesColors[0]} stopOpacity={0.24} />
              <Stop offset="1" stopColor={seriesColors[0]} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {series.length === 1 && series[0].points.length > 1 ? (
            <Path
              d={`${series[0].points
                .map((point, index) => `${index === 0 ? 'M' : 'L'}${scaleX(point.x)} ${scaleY(point.y)}`)
                .join(' ')} L${scaleX(series[0].points[series[0].points.length - 1].x)} ${PADDING.top + plotHeight} L${scaleX(series[0].points[0].x)} ${PADDING.top + plotHeight} Z`}
              fill="url(#chart-wash)"
            />
          ) : null}

          {series.map((s) => (
            <G key={s.field}>
              {s.points.length > 1 ? (
                <Path
                  d={s.points
                    .map((point, index) => `${index === 0 ? 'M' : 'L'}${scaleX(point.x)} ${scaleY(point.y)}`)
                    .join(' ')}
                  stroke={s.color}
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ) : null}
              {s.points.map((point, index) => (
                <Circle
                  key={`${s.field}-${point.x}-${index}`}
                  cx={scaleX(point.x)}
                  cy={scaleY(point.y)}
                  r={s.points.length > 30 ? 3 : 4.5}
                  fill={point.level ? theme[VIVID[point.level]] : s.color}
                  stroke={theme.card}
                  strokeWidth={1.8}
                />
              ))}
            </G>
          ))}

          <SvgText x={PADDING.left} y={height - 6} fill={theme.textSecondary} fontSize={11} fontWeight="500">
            {formatDate(xMin)}
          </SvgText>
          {xMax !== xMin ? (
            <SvgText
              x={PADDING.left + plotWidth}
              y={height - 6}
              fill={theme.textSecondary}
              fontSize={11}
              fontWeight="500"
              textAnchor="end">
              {formatDate(xMax)}
            </SvgText>
          ) : null}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}

      <View style={styles.legend}>
        {series.length > 1
          ? series.map((s) => (
              <View key={s.field} style={styles.legendItem}>
                <View style={[styles.swatch, { backgroundColor: s.color }]} />
                <ThemedText type="footnote" weight="500" themeColor="textSecondary">
                  {s.label}
                </ThemedText>
              </View>
            ))
          : null}
        <ThemedText type="footnote" weight="500" themeColor="textSecondary" style={styles.unitLabel}>
          {displayUnit(metric, prefs)}
        </ThemedText>
      </View>
    </View>
  );
}

/** Turns the band ladder into shadeable ranges in display units. */
function toRects(
  bands: { upTo: number | null; level: RangeLevel }[],
  metric: MetricKey,
  prefs: UnitPrefs
): BandRect[] {
  const rects: BandRect[] = [];
  let lower = -Infinity;
  for (const band of bands) {
    const upper = band.upTo === null ? Infinity : toDisplay(metric, band.upTo, prefs);
    rects.push({ from: lower, to: upper, level: band.level });
    lower = upper;
  }
  return rects;
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.one },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one + 2 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  unitLabel: { marginLeft: 'auto' },
});
