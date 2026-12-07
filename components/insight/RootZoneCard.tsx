import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing } from '@/constants/theme';
import { Shape as Morph } from '@/features/shapes';
import { Home } from './homeType';

/**
 * How much water the soil is actually holding.
 *
 * This is a measurement, not the water balance — NASA POWER reads the root
 * zone directly, while the irrigation figure on the weather card is water in
 * against water out. They can disagree, and when they do the farmer is told
 * so rather than being handed whichever one the app happened to prefer.
 */

const WATER = '#0b3d63';

function RootZoneCardInner({
  percent,
  band,
  note,
  noteTone = 'agrees',
  measuredOn,
  onPress,
}: {
  /** 0-100, or null when no pass has carried a reading. */
  percent: number | null;
  /** The reading in words, when there is one. */
  band: string | null;
  /** What the measurement means next to the water balance. Always said. */
  note: string | null;
  /** 'agrees' when the two readings line up, 'differs' when they do not. */
  noteTone?: 'agrees' | 'differs';
  measuredOn: string | null;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={styles.card}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        percent === null
          ? 'Root zone water, no reading yet'
          : `Root zone water ${percent} per cent of saturation${band ? `, ${band}` : ''}`
      }
    >
      <View style={styles.head}>
        <Morph name="clover" size={52} color={Colors.skyContainer}>
          <MaterialIcons name="water-drop" size={24} color={WATER} />
        </Morph>

        <View style={styles.headText}>
          <Text style={Home.eyebrow}>ROOT ZONE WATER</Text>
          <View style={styles.readingRow}>
            <Text style={Home.reading}>{percent === null ? '—' : `${percent}%`}</Text>
            <Text style={Home.readingUnit}>of saturation</Text>
          </View>
        </View>

        {band ? (
          <View style={styles.chip}>
            <Text style={styles.chipText}>{band}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.min(100, Math.max(0, percent ?? 0))}%` }]} />
      </View>

      {/*
        Said whichever way it falls. A note that only appears on a
        disagreement leaves the farmer unsure whether the quiet days mean
        agreement or a missing reading.
      */}
      {note ? (
        <View style={[styles.note, noteTone === 'differs' ? styles.noteDiffers : styles.noteAgrees]}>
          <MaterialIcons
            name={noteTone === 'differs' ? 'info' : 'check'}
            size={20}
            color={noteTone === 'differs' ? '#5c4200' : Colors.primary}
            style={styles.noteIcon}
          />
          <Text
            style={[styles.noteText, noteTone === 'differs' ? styles.noteInkDiffers : styles.noteInkAgrees]}
          >
            {note}
          </Text>
        </View>
      ) : null}

      <Text style={[Home.provenance, styles.provenance]}>
        NASA POWER{measuredOn ? ` · measured ${measuredOn}` : ''} · runs 2–3 days behind
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: Shape.extraLarge,
    backgroundColor: Colors.surfaceContainerLowest,
    ...Elevation.level1,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headText: { flex: 1, minWidth: 0 },
  readingRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  chip: {
    height: 28,
    paddingHorizontal: Spacing.md,
    borderRadius: 14,
    justifyContent: 'center',
    backgroundColor: Colors.secondaryContainer,
  },
  chipText: { fontSize: 13, lineHeight: 18, fontWeight: '800', color: '#344b40' },
  track: {
    marginTop: Spacing.md,
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  fill: { height: 10, borderRadius: 5, backgroundColor: WATER },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: Spacing.md,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Shape.large,
  },
  noteDiffers: { backgroundColor: '#ffdf9e' },
  noteAgrees: { backgroundColor: Colors.secondaryContainer },
  noteIcon: { paddingTop: 1 },
  noteText: { flex: 1, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  noteInkDiffers: { color: '#2a1f00' },
  noteInkAgrees: { color: Colors.onSecondaryContainer },
  /** The bar and the footnote are different kinds of fact; keep them apart. */
  provenance: { marginTop: Spacing.sm },
});

/*
 * Memoised: the dashboard above re-renders often and this takes no props from
 * it — it has its own queries. Without this, every dashboard render re-ran
 * this subtree's hooks and rebuilt its tree for no change.
 */
export const RootZoneCard = memo(RootZoneCardInner);
