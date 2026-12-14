import { BlurView } from 'expo-blur';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import type { Translate } from '@/i18n';

/**
 * What stands over a paid part of the app for someone without a
 * subscription (owner's word, 2026-10-23): the shape of the thing washed out
 * under a veil of the card's own paper, a breath of blur so nothing behind
 * it reads as text, and a line saying it comes with the subscription, with
 * the way in under it. The parent clips it and takes the tap.
 *
 * Faded rather than frosted, and words rather than a lock, since 2026-12-14
 * (owner's word, after a screenshot of another journal's paid charts): under
 * heavy frost the shapes melted into a grey cloud that said nothing about
 * what the subscription opens; washed out, they still look like a chart or a
 * row of topics.
 */
export function LockOverlay(props: {
  readonly t: Translate;
  /**
   * How much of the paper lies over the shapes. Heavier over colour: the
   * months' mood bands ran into the line set over them (owner's word,
   * 2026-12-14).
   */
  readonly veil?: number;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <>
      <BlurView
        intensity={theme.isDark ? 8 : 6}
        tint={theme.isDark ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: theme.palette.paper, opacity: props.veil ?? 0.72 }]}
      />
      <View
        style={[
          StyleSheet.absoluteFill,
          { alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
        ]}
      >
        {/* Semibold, both: over the veil the regular weight read as faint as the shapes under it. */}
        <AppText variant="body" align="center" style={{ fontFamily: fonts.strong }}>
          {props.t('subs.lockedLine')}
        </AppText>
        <AppText variant="label" color="accentInk" align="center" style={{ fontFamily: fonts.strong }}>
          {props.t('subs.learnMore')}
        </AppText>
      </View>
    </>
  );
}

/** What a screen reader says for a locked block, which is one button. */
export function lockLabel(t: Translate): string {
  return `${t('subs.lockedLine')}. ${t('subs.learnMore')}`;
}

/** How long the line stands, picked by the entry's id so the cards do not all look alike. */
const LINE_WIDTHS = ['82%', '64%', '74%', '58%', '70%'] as const;

/**
 * Where a locked entry's sentence would be (owner's word, 2026-11-17): one
 * faint line, and nothing of the words. The card around it keeps its day, its
 * time and its mood's colour, with a small lock where the emotion was.
 */
export function LockedLine(props: {
  readonly entryId: string;
  /** On the accent's soft tint (the month-ago card), where the hairline beige reads as a stain. */
  readonly onAccent?: boolean;
}): React.JSX.Element {
  const theme = useTheme();
  let sum = 0;

  for (const char of props.entryId) {
    sum += char.charCodeAt(0);
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 10,
        width: LINE_WIDTHS[sum % LINE_WIDTHS.length],
        borderRadius: 5,
        // The card's own hairline colour: there, and quieter than any word.
        backgroundColor: props.onAccent === true ? theme.palette.accentInk : theme.palette.line,
        opacity: props.onAccent === true ? 0.14 : 1,
        marginVertical: 6,
      }}
    />
  );
}
