import { StyleSheet, Text, View } from 'react-native';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';

/**
 * What to do about it, in order.
 *
 * Numbered rather than bulleted: these are steps that follow one another —
 * burning the worst leaves before spraying is not the same as spraying then
 * burning — and a bullet says nothing about sequence.
 */
export function Steps({ items }: { items: string[] }) {
  return (
    <View style={styles.list}>
      {items.map((text, i) => (
        <View key={text} style={styles.row}>
          <View style={styles.badge}>
            <Text style={styles.number}>{i + 1}</Text>
          </View>
          <Text style={styles.text}>{text}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.md },
  row: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  badge: {
    width: 26, height: 26, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.primaryFixed, marginTop: 1,
  },
  number: { ...TypeEmphasized.labelMedium, color: Colors.onPrimaryFixedVariant },
  text: { ...Type.bodyMedium, color: Colors.onSurface, flex: 1, lineHeight: 22 },
});
