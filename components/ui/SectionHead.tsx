import { Pressable, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, FontFace, Spacing } from '@/constants/theme';
import { Home } from '@/components/insight/homeType';

/**
 * A heading with somewhere to go.
 *
 * Every section on the home screen is a summary of a fuller screen, and the
 * action is how a farmer reaches it. Putting it in the heading keeps the
 * route visible without a button competing with the content below.
 */
export function SectionHead({
  title,
  actionLabel,
  onAction,
  aside,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  /** A count or a scope, where there is nowhere to go. */
  aside?: string;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      {aside && !onAction ? <Text style={Home.sectionAside}>{aside}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          style={styles.action}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
          <MaterialIcons name="chevron-right" size={18} color={Colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  title: { ...Home.section },
  action: { flexDirection: 'row', alignItems: 'center' },
  actionText: { ...Home.sectionAside, color: Colors.primary, fontFamily: FontFace.bold },
});
