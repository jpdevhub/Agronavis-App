import { StyleSheet } from 'react-native';
import { Colors, FontFace } from '@/constants/theme';

/**
 * The home screen's own type scale, taken from the design.
 *
 * The MD3 roles in `Type` are a size apart from these at several steps, and
 * mixing the two is what made the task titles read smaller than the soil
 * tiles sitting right above them. Everything on this screen measures itself
 * against this one list.
 */
export const Home = StyleSheet.create({
  /** Section headings: Your field, Upcoming tasks, From the satellites. */
  section: { fontFamily: FontFace.bold, fontSize: 20, lineHeight: 26, color: Colors.onSurface },
  /** The link beside a section heading, and counts like "3 this week". */
  sectionAside: { fontFamily: FontFace.regular, fontSize: 12, lineHeight: 16, color: Colors.onSurfaceVariant },

  /** Small capitals above a reading: ROOT ZONE WATER, STUBBLE WATCH. */
  eyebrow: {
    fontFamily: FontFace.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1,
    color: Colors.onSurfaceVariant,
  },

  /** A card's own headline. */
  cardTitle: { fontFamily: FontFace.bold, fontSize: 17, lineHeight: 23, color: Colors.onSurface },
  /** A row inside a list of them — a task, a nutrient. */
  rowTitle: { fontFamily: FontFace.semiBold, fontSize: 16, lineHeight: 22, color: Colors.onSurface },
  /** Where and when, under a row title. */
  rowMeta: { fontFamily: FontFace.regular, fontSize: 13, lineHeight: 18, color: Colors.onSurfaceVariant },

  /** The big number on a reading. */
  reading: { fontFamily: FontFace.extraBold, fontSize: 30, lineHeight: 36, letterSpacing: -0.8, color: Colors.onSurface },
  /** What the big number is of. */
  readingUnit: { fontFamily: FontFace.regular, fontSize: 15, lineHeight: 20, color: Colors.onSurfaceVariant },

  /** Where a number came from and how far behind it runs. */
  provenance: { fontFamily: FontFace.regular, fontSize: 12, lineHeight: 16, color: Colors.outline },

  /** Nutrient tiles. */
  tileName: { fontFamily: FontFace.semiBold, fontSize: 14, lineHeight: 19, color: Colors.onSurface },
  tileLevel: { fontFamily: FontFace.bold, fontSize: 13, lineHeight: 18 },
});
