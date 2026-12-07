import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Colors, Elevation, Shape, Spacing, Type, TypeEmphasized } from '@/constants/theme';
import { SHEET_MAX_WIDTH } from '@/constants/layout';

/**
 * Sahayak, without leaving the screen.
 *
 * Most questions a farmer has while looking at their field are one line
 * long, and sending them to a full chat screen to ask one costs the context
 * they were looking at. The sheet keeps the field behind it and hands over
 * to the full screen when a conversation actually starts.
 *
 * The suggestions are built from what is on the screen rather than being a
 * fixed list — a prompt about crop vigour is only worth offering when the
 * vigour has moved.
 */
export function QuickAskSheet({
  visible,
  contextLine,
  fieldName,
  cropName,
  suggestions,
  onAsk,
  onExpand,
  onClose,
}: {
  visible: boolean;
  /** What Sahayak already knows, in one sentence. Null when it knows nothing. */
  contextLine: string | null;
  fieldName: string | null;
  cropName: string | null;
  suggestions: string[];
  onAsk: (question: string) => void;
  onExpand: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();

  const knows = useMemo(() => {
    if (fieldName && cropName) return `Knows your ${fieldName} field and its ${cropName}`;
    if (fieldName) return `Knows your ${fieldName} field`;
    return 'Answers in your language';
  }, [fieldName, cropName]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close Sahayak" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <View style={styles.grabber} />

        <View style={styles.head}>
          <View style={styles.headText}>
            <Text style={styles.title}>Sahayak</Text>
            <Text style={styles.knows}>{knows}</Text>
          </View>
          <Pressable
            onPress={onExpand}
            style={styles.headBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Open the full conversation"
          >
            <MaterialIcons name="open-in-full" size={20} color={Colors.onSurfaceVariant} />
          </Pressable>
          <Pressable
            onPress={onClose}
            style={styles.headBtn}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <MaterialIcons name="close" size={22} color={Colors.onSurfaceVariant} />
          </Pressable>
        </View>

        {contextLine ? (
          <View style={styles.context}>
            <Text style={styles.contextText}>{contextLine}</Text>
          </View>
        ) : null}

        {suggestions.length > 0 ? (
          <>
            <Text style={styles.eyebrow}>TRY ASKING</Text>
            <ScrollView style={styles.list} keyboardShouldPersistTaps="handled">
              {suggestions.map((question) => (
                <Pressable
                  key={question}
                  style={styles.suggestion}
                  onPress={() => onAsk(question)}
                  accessibilityRole="button"
                  accessibilityLabel={question}
                >
                  <Text style={styles.suggestionText}>{question}</Text>
                  <MaterialIcons name="north-east" size={18} color={Colors.primary} />
                </Pressable>
              ))}
            </ScrollView>
          </>
        ) : null}

        <Pressable
          style={styles.input}
          onPress={onExpand}
          accessibilityRole="button"
          accessibilityLabel="Type or speak your question"
        >
          <TextInput
            style={styles.inputText}
            placeholder="Type or speak your question"
            placeholderTextColor={Colors.onSurfaceVariant}
            editable={false}
            pointerEvents="none"
          />
          <MaterialIcons name="photo-camera" size={22} color={Colors.onSurfaceVariant} />
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.32)' },
  sheet: {
    backgroundColor: Colors.surfaceContainerLowest,
    borderTopLeftRadius: Shape.extraLargeIncreased,
    borderTopRightRadius: Shape.extraLargeIncreased,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
    maxHeight: '78%',
    // A sheet spanning a 1280dp tablet is a screen, not a sheet.
    width: '100%',
    maxWidth: SHEET_MAX_WIDTH,
    alignSelf: 'center',
    ...Elevation.level3,
  },
  grabber: {
    alignSelf: 'center', width: 36, height: 4,
    borderRadius: Shape.full, backgroundColor: Colors.outlineVariant,
    marginBottom: Spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  headText: { flex: 1 },
  title: { ...TypeEmphasized.headlineSmall, color: Colors.onSurface },
  knows: { ...Type.bodySmall, color: Colors.onSurfaceVariant },
  headBtn: {
    width: 40, height: 40, borderRadius: Shape.full,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceContainerHigh,
  },
  context: {
    padding: Spacing.lg, borderRadius: Shape.large,
    backgroundColor: Colors.surfaceContainerLow,
  },
  contextText: { ...Type.bodyMedium, color: Colors.onSurface },
  eyebrow: { ...TypeEmphasized.labelMedium, color: Colors.onSurfaceVariant, letterSpacing: 1 },
  list: { flexGrow: 0 },
  suggestion: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    minHeight: 56, paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1, borderBottomColor: Colors.surfaceContainerHigh,
  },
  suggestionText: { ...TypeEmphasized.titleSmall, color: Colors.onSurface, flex: 1 },
  input: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    minHeight: 56, paddingHorizontal: Spacing.lg,
    borderRadius: Shape.full, borderWidth: 1, borderColor: Colors.outlineVariant,
  },
  inputText: { ...Type.bodyLarge, flex: 1, color: Colors.onSurface },
});
