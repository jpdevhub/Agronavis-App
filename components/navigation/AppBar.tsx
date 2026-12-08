import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { CONTENT_MAX_WIDTH } from '@/constants/layout';

/**
 * The bar at the top of every main screen.
 *
 * Search leads it, because the app has more screens than four tabs can
 * carry and typing a word is the shortest path to any of them. The
 * microphone speaks into that search rather than opening the assistant: a
 * farmer who cannot comfortably type would otherwise have no way to search
 * at all. Sahayak has its own button in the navigation row.
 */
export function AppBar({
  avatarUrl,
  initials,
  unread,
  onSearch,
  onSpeak,
  onAlerts,
  onProfile,
}: {
  avatarUrl?: string | null;
  initials: string;
  unread: number;
  onSearch: () => void;
  onSpeak: () => void;
  onAlerts: () => void;
  onProfile: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingTop: insets.top + Spacing.sm }]}>
      <Pressable
        style={styles.search}
        onPress={onSearch}
        accessibilityRole="search"
        accessibilityLabel="Search Agronavis"
      >
        <MaterialIcons name="search" size={22} color={Colors.onSurfaceVariant} />
        <Text style={styles.searchText} numberOfLines={1}>
          Search Agronavis
        </Text>
        <Pressable
          onPress={onSpeak}
          style={styles.mic}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Search by voice"
        >
          <MaterialIcons name="mic" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>
      </Pressable>

      <Pressable
        onPress={onAlerts}
        style={styles.iconBtn}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={unread > 0 ? `Alerts, ${unread} unread` : 'Alerts'}
      >
        <MaterialIcons
          name={unread > 0 ? 'notifications-active' : 'notifications-none'}
          size={24}
          color={Colors.onSurface}
        />
        {unread > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
          </View>
        ) : null}
      </Pressable>

      <Pressable onPress={onProfile} accessibilityRole="button" accessibilityLabel="Your profile">
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.initials}>{initials}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.surface,
    // The search field grows to fill this row, so on a wide window an
    // unclamped bar gave a search box the width of the screen sitting above a
    // clamped column of cards. Held to the same column so the two line up.
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 52,
    paddingLeft: Spacing.lg,
    paddingRight: Spacing.sm,
    borderRadius: Shape.full,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  searchText: { ...Type.bodyLarge, flex: 1, color: Colors.onSurfaceVariant },
  mic: {
    width: 40,
    height: 40,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtn: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: Shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.error,
  },
  badgeText: { ...TypeEmphasized.labelSmall, color: Colors.onError, fontSize: 10 },
  avatar: { width: 40, height: 40, borderRadius: Shape.full },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.tertiaryContainer,
  },
  initials: { ...TypeEmphasized.titleSmall, color: Colors.onTertiaryContainer },
});
