import { StyleSheet, Text, View } from 'react-native';
import type { SolarDay } from '@agronavis/shared-types';
import { Colors, Elevation, Shape, Spacing } from '@/constants/theme';

/**
 * One day of NASA POWER measurements, as published.
 *
 * Every figure here is measured except ET₀, which is computed from the five
 * above it by FAO-56. That is labelled, because a farmer comparing this
 * against another source should know which number is an observation and
 * which is arithmetic.
 */

function Figure({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <View style={styles.figure}>
      <Text style={styles.figureLabel}>{label}</Text>
      <View style={styles.figureValueRow}>
        <Text style={styles.figureValue}>{value}</Text>
        <Text style={styles.figureUnit}>{unit}</Text>
      </View>
    </View>
  );
}

export function MeasurementDay({ day }: { day: SolarDay }) {
  const when = new Date(day.date);
  const title = Number.isNaN(when.getTime())
    ? day.date
    : when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  // What the crop used, less what fell. Negative means rain covered it.
  const balance = day.et0 - day.precipitation;

  const pct = (v: number | null) => (v === null ? '—' : String(Math.round(v * 100)));

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <View style={[styles.balance, balance <= 0 && styles.balanceOk]}>
          <Text style={[styles.balanceText, balance <= 0 && styles.balanceOkText]}>
            {balance > 0 ? '' : '−'}
            {Math.abs(balance).toFixed(1)} mm
          </Text>
        </View>
      </View>

      <View style={styles.grid}>
        <Figure label="Solar" value={day.solarRadiation.toFixed(1)} unit="MJ/m²" />
        <Figure label="Max temp" value={String(Math.round(day.temperatureMax))} unit="°C" />
        <Figure label="Min temp" value={String(Math.round(day.temperatureMin))} unit="°C" />
        <Figure label="Humidity" value={String(Math.round(day.humidity))} unit="%" />
        <Figure label="Wind at 2 m" value={day.windSpeed2m.toFixed(1)} unit="m/s" />
        <Figure label="Rainfall" value={day.precipitation.toFixed(1)} unit="mm" />
        <Figure label="Root zone water" value={pct(day.soilWetnessRoot)} unit="%" />
        <Figure label="Surface water" value={pct(day.soilWetnessSurface)} unit="%" />
        <Figure label="ET₀ (derived)" value={day.et0.toFixed(1)} unit="mm" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    gap: Spacing.md,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flex: 1, fontSize: 17, lineHeight: 23, fontWeight: '800', color: Colors.onSurface },
  balance: {
    height: 28,
    paddingHorizontal: Spacing.md,
    borderRadius: 14,
    justifyContent: 'center',
    backgroundColor: '#ffdf9e',
  },
  /** Green when rain covered the day's use, amber when it did not. */
  balanceOk: { backgroundColor: Colors.secondaryContainer },
  balanceText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: '#5c4200' },
  balanceOkText: { color: Colors.onSecondaryContainer },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.md, columnGap: Spacing.sm },
  figure: { width: '31%', minWidth: 92 },
  figureLabel: { fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant },
  figureValueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  figureValue: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: Colors.onSurface },
  figureUnit: { fontSize: 11, lineHeight: 16, color: Colors.onSurfaceVariant },
});
