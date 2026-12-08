import { StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { NearbyFire } from '@agronavis/shared-types';
import { Colors, Shape, Spacing } from '@/constants/theme';
import { compassName } from './FireCompass';

/**
 * One fire, said as a farmer would ask about it: how far, which way, and is
 * its smoke coming here.
 *
 * Distance leads because it is the first thing anyone looks for, but the
 * upwind mark is what decides whether it matters — so it sits at the other
 * end of the row where the eye finishes.
 */

/** FIRMS brightness, in kelvin, as words. */
export function intensity(brightnessK: number): string {
  if (brightnessK >= 360) return 'Burning hard';
  if (brightnessK >= 330) return 'Well alight';
  return 'Smouldering';
}

/** "16 Nov 08:12 UTC" from FIRMS' date and its HHMM time. */
function seenAt(date: string, time: string): string {
  const when = new Date(date);
  const day = Number.isNaN(when.getTime())
    ? date
    : when.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const hhmm = time.padStart(4, '0');
  return `${day} ${hhmm.slice(0, 2)}:${hhmm.slice(2)} UTC`;
}

export function FireRow({ fire }: { fire: NearbyFire }) {
  const where = compassName(fire.bearingDeg);
  const place = [where.replace(/^./, (c) => c.toUpperCase()), fire.region].filter(Boolean).join(' · ');

  return (
    <View
      style={styles.row}
      accessibilityRole="text"
      accessibilityLabel={
        `${Math.round(fire.distanceKm)} kilometres ${where}. ` +
        `${intensity(fire.brightnessK)}. ${fire.upwind ? 'Upwind of you.' : ''}`
      }
    >
      <View style={[styles.badge, fire.upwind ? styles.badgeUpwind : styles.badgeDownwind]}>
        <Text style={[styles.distance, fire.upwind ? styles.inkUpwind : styles.inkDownwind]}>
          {Math.round(fire.distanceKm)}
        </Text>
        <Text style={[styles.unit, fire.upwind ? styles.inkUpwind : styles.inkDownwind]}>km</Text>
      </View>

      <View style={styles.text}>
        <Text style={styles.place} numberOfLines={1}>{place}</Text>
        <Text style={styles.detail} numberOfLines={1}>
          {intensity(fire.brightnessK)} · {seenAt(fire.acquiredDate, fire.acquiredTime)}
        </Text>
      </View>

      {fire.upwind ? (
        <View style={styles.upwind}>
          <MaterialIcons name="air" size={15} color={Colors.onErrorContainer} />
          <Text style={styles.upwindText}>Upwind</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  badge: {
    width: 54,
    height: 54,
    borderRadius: Shape.large,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeUpwind: { backgroundColor: Colors.errorContainer },
  badgeDownwind: { backgroundColor: '#ffdf9e' },
  distance: { fontSize: 20, lineHeight: 24, fontWeight: '800' },
  unit: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  inkUpwind: { color: Colors.onErrorContainer },
  inkDownwind: { color: '#5c4200' },
  text: { flex: 1, minWidth: 0 },
  place: { fontSize: 16, lineHeight: 22, fontWeight: '800', color: Colors.onSurface },
  detail: { fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },
  upwind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: Spacing.md,
    borderRadius: Shape.full,
    backgroundColor: Colors.errorContainer,
  },
  upwindText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: Colors.onErrorContainer },
});
