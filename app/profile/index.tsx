import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, Pressable,
  StyleSheet, StatusBar, Image, Alert, Linking,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useGoBack } from '@/hooks/useGoBack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Notifications from 'expo-notifications';
import { Colors, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { useAuthStore } from '@/store/useAuthStore';
import { useFarmer, useUpdateFarmer } from '@/hooks/useFarmer';
import { useFarmFields } from '@/hooks/useFarmFields';
import { useActiveCrops } from '@/hooks/useActiveCrops';
import { farmerApi } from '@/services/endpoints';
import { isInterfaceReady, setAppLanguage } from '@/i18n';
import { LANGUAGES } from '@/constants';
import { Layout } from '@/constants/layout';
import { Loader, NavScrim } from '@/components/ui';
import { SCHEMES } from '@/features/schemes/seed';
import { daysLeft } from '@/features/schemes/types';
import { closingSoon, maskPhone, profileStats } from '@/features/profile/summary';

/**
 * A farmer's own page.
 *
 * It opens with what they have — plots, ground, crops in the season running
 * now — because those are the numbers that say the app knows their farm. The
 * settings follow, grouped so the thing being looked for is found by reading
 * one heading rather than the whole list.
 */

function initialsOf(name: string | undefined, email: string | undefined): string {
  const source = (name || email || 'A').trim();
  return source.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

const CLOSES = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

export default function ProfileScreen() {
  const router = useRouter();
  const goBack = useGoBack('/(tabs)/dashboard');
  const insets = useSafeAreaInsets();
  const signOut = useAuthStore((state) => state.signOut);
  const [deleting, setDeleting] = useState(false);

  /**
   * Asks once, in plain words, then does it.
   *
   * Deliberately not a "type DELETE to confirm" ritual: the people using this
   * read at a range of levels, and a sentence naming exactly what goes is
   * clearer than a password-style gate.
   */
  const confirmDelete = useCallback(() => {
    Alert.alert(
      'Delete your account?',
      'Your farm, your fields, your scans and your saved advice will all be removed. '
      + 'This cannot be undone.',
      [
        { text: 'Keep my account', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await farmerApi.deleteAccount();
              await signOut();
              router.replace('/(auth)/welcome' as never);
            } catch (error) {
              setDeleting(false);
              Alert.alert(
                'Could not delete the account',
                (error as Error).message || 'Please try again in a moment.',
              );
            }
          },
        },
      ],
    );
  }, [signOut, router]);

  const { data: farmer, isLoading } = useFarmer();
  const updateFarmer = useUpdateFarmer();
  const { data: fields } = useFarmFields();
  const { byField } = useActiveCrops();
  const [langOpen, setLangOpen] = useState(false);

  /**
   * Whether alerts can actually reach this phone.
   *
   * Read from the system rather than from a preference of ours: a farmer who
   * turned notifications off in Android settings is not going to be served by
   * a row that says "On" because our own flag was never changed.
   */
  const [notifyOn, setNotifyOn] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    Notifications.getPermissionsAsync()
      .then((p) => { if (!cancelled) setNotifyOn(p.granted); })
      .catch(() => { if (!cancelled) setNotifyOn(null); });
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => profileStats(fields, byField), [fields, byField]);
  const soon = useMemo(() => closingSoon(SCHEMES), []);
  const place = [farmer?.district, farmer?.state].filter(Boolean).join(', ');
  const language = LANGUAGES.find((l) => l.code === farmer?.language)?.label ?? 'English';

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" />

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => goBack()} style={styles.iconBtn}>
          <MaterialIcons name="arrow-back" size={22} color={Colors.onSurface} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={styles.iconBtn} />
      </View>

      {isLoading ? (
        <View style={styles.loader}><Loader size={48} /></View>
      ) : (
        <ScrollView
          contentContainerStyle={[Layout.content, styles.scroll, { paddingBottom: insets.bottom + Spacing.xl }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            {farmer?.avatarUrl ? (
              <Image source={{ uri: farmer.avatarUrl }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarInitials}>
                  {initialsOf(farmer?.fullName, farmer?.email)}
                </Text>
              </View>
            )}
            <View style={styles.heroText}>
              <Text style={styles.name} numberOfLines={1}>{farmer?.fullName ?? 'Farmer'}</Text>
              <Text style={styles.heroSub} numberOfLines={1}>
                {place ? `Farmer · ${place}` : 'Farmer'}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
              onPress={() => router.push('/profile/edit' as never)}
            >
              <Text style={styles.editBtnText}>Edit profile</Text>
            </Pressable>
          </View>

          <View style={styles.stats}>
            <Stat value={String(stats.fields)} label={stats.fields === 1 ? 'field' : 'fields'} />
            <View style={styles.statDivider} />
            <Stat value={stats.acres.toFixed(1)} label="acres" />
            <View style={styles.statDivider} />
            <Stat value={String(stats.crops)} label={`crops this ${stats.season}`} />
          </View>

          {soon.length > 0 && (
            <>
              <SectionHead
                title="Schemes closing soon"
                action={`All ${SCHEMES.length}`}
                onAction={() => router.push('/schemes' as never)}
              />
              <View style={styles.card}>
                {soon.map((scheme, i) => {
                  const left = daysLeft(scheme);
                  const closes = scheme.closesOn
                    ? CLOSES.format(new Date(`${scheme.closesOn}T00:00:00`))
                    : null;
                  return (
                    <Pressable
                      key={scheme.id}
                      onPress={() => router.push(`/schemes/${scheme.id}` as never)}
                      style={({ pressed }) => [
                        styles.listRow,
                        i > 0 && styles.listRowDivided,
                        pressed && styles.pressed,
                      ]}
                    >
                      <MaterialIcons name="verified" size={20} color={Colors.primary} />
                      <View style={styles.rowContent}>
                        <Text style={styles.rowTitle} numberOfLines={1}>{scheme.name}</Text>
                        {closes && (
                          <Text style={styles.rowNote} numberOfLines={1}>
                            Enrol by {closes}
                            {left !== null && left <= 30 ? ` · ${left} days left` : ''}
                          </Text>
                        )}
                      </View>
                      <MaterialIcons name="chevron-right" size={22} color={Colors.outline} />
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}

          <SectionHead title="ACCOUNT" />
          <View style={styles.card}>
            <InfoRow icon="call" label="Phone" value={maskPhone(farmer?.phone)} />
            <InfoRow
              icon="place"
              label="State and district"
              value={place || 'Not set'}
              divided
            />
          </View>

          <SectionHead title="SETTINGS" />
          <View style={styles.card}>
            <LinkRow
              icon="translate"
              label="Language"
              value={language}
              chevron={langOpen ? 'expand-less' : 'expand-more'}
              onPress={() => setLangOpen((v) => !v)}
            />
            {langOpen && (
              <View style={styles.langList}>
                {LANGUAGES.map((l) => (
                  <TouchableOpacity
                    key={l.code}
                    onPress={() => {
                      setAppLanguage(l.code);
                      updateFarmer.mutate({ language: l.code } as never);
                      setLangOpen(false);
                    }}
                    style={[styles.langRow, l.code === farmer?.language && styles.langRowActive]}
                  >
                    <Text style={[styles.langRowText, l.code === farmer?.language && styles.langRowTextActive]}>
                      {l.label}
                    </Text>
                    {/* The interface is translated into two languages so far.
                        Picking another still works — Sahayak answers in it —
                        but the screens stay in English, and saying so beats
                        letting someone choose and wonder what broke. */}
                    {!isInterfaceReady(l.code) ? (
                      <Text style={styles.langSoon}>Coming soon</Text>
                    ) : null}
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <LinkRow
              icon="notifications-none"
              label="Notifications"
              value={notifyOn === null ? '' : notifyOn ? 'On' : 'Off'}
              onPress={() => Linking.openSettings()}
              divided
            />
            <LinkRow
              icon="shield"
              label="Security and two-factor"
              onPress={() => router.push('/profile/security' as never)}
              divided
            />
            <LinkRow
              icon="block"
              label="Blocked farmers"
              onPress={() => router.push('/profile/blocked' as never)}
              divided
            />
          </View>

          <SectionHead title="ABOUT" />
          <View style={styles.card}>
            {/* Reachable in-app, which the Play Store requires of the privacy
                policy and which a farmer needs anyway once they have agreed to
                something at sign-up and want to read it properly. */}
            <LinkRow
              icon="verified-user"
              label="How we protect your data"
              onPress={() => router.push('/legal/security' as never)}
            />
            <LinkRow
              icon="lock-outline"
              label="Privacy Policy"
              onPress={() => router.push('/legal/privacy' as never)}
              divided
            />
            <LinkRow
              icon="description"
              label="Terms and Conditions"
              onPress={() => router.push('/legal/terms' as never)}
              divided
            />
          </View>

          <TouchableOpacity style={styles.logoutBtn} onPress={() => signOut()} activeOpacity={0.85}>
            <MaterialIcons name="logout" size={20} color={Colors.error} />
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>

          {/*
            Google Play has required an in-app route to account deletion since
            2022 and rejects apps that lack one. Set apart from Log Out and
            behind a confirmation, because the two sit next to each other and
            only one of them can be undone.
          */}
          <TouchableOpacity
            style={styles.deleteBtn}
            onPress={confirmDelete}
            activeOpacity={0.85}
            disabled={deleting}
            accessibilityRole="button"
            accessibilityLabel="Delete my account"
          >
            {deleting ? (
              <Loader size={20} />
            ) : (
              <MaterialIcons name="delete-forever" size={20} color={Colors.onErrorContainer} />
            )}
            <Text style={styles.deleteText}>
              {deleting ? 'Deleting your account' : 'Delete my account'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.deleteNote}>
            This removes your farm, your fields and every scan you have saved. It cannot be undone.
          </Text>

          <View style={{ height: 100 }} />
        </ScrollView>
      )}
      <NavScrim />
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={2}>{label}</Text>
    </View>
  );
}

function SectionHead({
  title, action, onAction,
}: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction && (
        <Pressable onPress={onAction} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

function InfoRow({
  icon, label, value, divided,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value: string;
  divided?: boolean;
}) {
  return (
    <View style={[styles.listRow, divided && styles.listRowDivided]}>
      <MaterialIcons name={icon} size={20} color={Colors.primary} />
      <View style={styles.rowContent}>
        <Text style={styles.rowNote}>{label}</Text>
        <Text style={styles.rowTitle} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

function LinkRow({
  icon, label, value, chevron, onPress, divided,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  value?: string;
  chevron?: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  divided?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.listRow, divided && styles.listRowDivided, pressed && styles.pressed]}
      accessibilityRole="button"
    >
      <MaterialIcons name={icon} size={20} color={Colors.primary} />
      <Text style={styles.rowLink} numberOfLines={1}>{label}</Text>
      {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
      <MaterialIcons name={chevron ?? 'chevron-right'} size={22} color={Colors.outline} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.surface },
  loader: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.outlineVariant,
  },
  iconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...TypeEmphasized.titleLarge, color: Colors.onSurface, flex: 1 },

  scroll: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg },

  // Who they are
  hero: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: { width: 60, height: 60, borderRadius: 30 },
  avatarFallback: {
    backgroundColor: Colors.secondaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { ...TypeEmphasized.titleLarge, color: Colors.onSecondaryFixed },
  heroText: { flex: 1, gap: 2 },
  name: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  heroSub: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },
  editBtn: {
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Shape.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    justifyContent: 'center',
  },
  editBtnText: { ...TypeEmphasized.labelLarge, color: Colors.onSurface },

  // What they farm
  stats: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Shape.large,
    paddingVertical: Spacing.md,
    marginTop: Spacing.lg,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: Spacing.xs },
  statValue: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  statLabel: { ...Type.bodySmall, color: Colors.onSurfaceVariant, textAlign: 'center' },
  statDivider: { width: 1, backgroundColor: Colors.outlineVariant, marginVertical: Spacing.xs },

  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  sectionTitle: { ...TypeEmphasized.labelSmall, color: Colors.onSurfaceVariant, letterSpacing: 1 },
  sectionAction: { ...TypeEmphasized.labelLarge, color: Colors.primary },

  card: { backgroundColor: Colors.surfaceContainerLow, borderRadius: Shape.large, overflow: 'hidden' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    minHeight: 56,
  },
  listRowDivided: { borderTopWidth: 1, borderTopColor: Colors.surface },
  rowContent: { flex: 1, gap: 1 },
  rowTitle: { ...TypeEmphasized.titleSmall, color: Colors.onSurface },
  rowNote: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  rowLink: { ...Type.bodyLarge, color: Colors.onSurface, flex: 1 },
  rowValue: { ...Type.bodyMedium, color: Colors.onSurfaceVariant },

  langList: { backgroundColor: Colors.surfaceContainerHigh },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  langRowActive: { backgroundColor: Colors.secondaryContainer },
  langRowText: { ...Type.bodyLarge, color: Colors.onSurface },
  langRowTextActive: { ...TypeEmphasized.bodyLarge, color: Colors.onSecondaryContainer },
  langSoon: { ...Type.bodySmall, color: Colors.onSurfaceVariant },

  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 52,
    borderRadius: Shape.full,
    borderWidth: 1,
    borderColor: Colors.error,
    marginTop: Spacing.xl,
  },
  logoutText: { ...TypeEmphasized.titleSmall, color: Colors.error },

  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 52,
    borderRadius: Shape.full,
    backgroundColor: Colors.errorContainer,
    marginTop: Spacing.md,
  },
  deleteText: { ...TypeEmphasized.titleSmall, color: Colors.onErrorContainer },
  deleteNote: { ...Type.bodySmall, color: Colors.onSurfaceVariant, marginTop: Spacing.sm },
});
