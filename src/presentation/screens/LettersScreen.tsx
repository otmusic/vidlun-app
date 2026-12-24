import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import type { LetterThread, ThreadLetter } from '@/application/use-cases/GetLetterThread';
import type { LetterWish } from '@/domain/entities/LetterWish';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { LetterMark } from '../components/Envelope';
import { Icon } from '../components/Icon';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { letterDay, openedMeta, quoted } from './letterWords';

/** The round mark each letter hangs from, and the line that strings them. */
const KNOT = 30;
const THREAD = 2;

/**
 * Every letter to one's future self on one thread (owner's pick, 2026-12-22,
 * canvas board LetterChainListB): when it was written and opened, its first
 * words, what of it came true, what was said back to it, and the next one, down to the letter
 * still sealed, which shows its day and nothing of itself. The marks are the
 * envelope's own face: awake for an opened letter, asleep for one that waits.
 *
 * A letter opens its page and a reply its own. Both always read: a reply is
 * not in the journal, and the lock is the journal's (2026-12-22).
 */
export function LettersScreen(props: {
  /** Null while they are read. */
  readonly thread: LetterThread | null;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onBack: () => void;
  readonly onOpenLetter: (id: string) => void;
  readonly onOpenEntry: (entry: MoodEntry) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { thread, t } = props;
  const letters = thread?.letters ?? [];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.palette.canvas }}
      contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM }}
    >
      <View style={{ flexDirection: 'row' }}>
        <BackButton t={t} onPress={props.onBack} />
      </View>
      <AppText variant="display" style={{ marginTop: 14 }}>
        {t('letter.mine')}
      </AppText>
      <AppText variant="secondary" color="inkSoft" style={{ marginTop: 8, marginBottom: 26 }}>
        {t('letter.mineNote')}
      </AppText>
      {letters.map((each, at) => (
        <Knot key={each.id} letter={each} last={at === letters.length - 1}>
          {each.state === 'opened' ? (
            <>
              <OpenedLetter letter={each} locale={props.locale} t={t} onOpen={props.onOpenLetter} />
              {each.replies.map((entry) => (
                <Reply key={entry.id} entry={entry} locale={props.locale} t={t} onOpenEntry={props.onOpenEntry} />
              ))}
            </>
          ) : (
            <WaitingLetter letter={each} locale={props.locale} t={t} onOpen={props.onOpenLetter} />
          )}
        </Knot>
      ))}
    </ScrollView>
  );
}

/** One letter's place on the thread: its mark, the line on to the next, and what it says. */
function Knot(props: {
  readonly letter: ThreadLetter;
  readonly last: boolean;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <View style={{ flexDirection: 'row', gap: 14, paddingBottom: props.last ? 0 : 24 }}>
      {props.last ? null : (
        <View
          style={{
            position: 'absolute',
            left: (KNOT - THREAD) / 2,
            top: KNOT,
            bottom: 0,
            width: THREAD,
            backgroundColor: theme.palette.line,
          }}
        />
      )}
      {/* The mark says nothing the line beside it does not, so a screen reader passes it by. */}
      <View accessibilityElementsHidden>
        <LetterMark size={KNOT} asleep={props.letter.state !== 'opened'} />
      </View>
      <View style={{ flex: 1, gap: 8 }}>{props.children}</View>
    </View>
  );
}

function OpenedLetter(props: {
  readonly letter: Extract<ThreadLetter, { readonly state: 'opened' }>;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpen: (id: string) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { letter } = props.letter;
  const words = quoted(letter.text, props.t);
  const came = letter.wishes.filter((wish) => wish.answer === 'cameTrue');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        props.onOpen(letter.id);
      }}
      style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.6 : 1 })}
    >
      <Dates
        title={letterDay(letter.writtenAt, props.locale)}
        meta={openedMeta(letter, props.locale, props.t)}
        mark={
          letter.source === 'voice'
            ? { icon: 'mic', says: props.t('letter.ofVoice') }
            : { icon: 'edit-3', says: props.t('letter.ofText') }
        }
      />
      {words === null && came.length === 0 ? null : (
        <View
          style={{
            borderWidth: 1,
            borderColor: theme.palette.line,
            borderRadius: 18,
            backgroundColor: theme.palette.paper,
            overflow: 'hidden',
          }}
        >
          {words === null ? null : (
            <AppText variant="body" style={{ paddingVertical: 12, paddingHorizontal: 14, fontSize: 15, lineHeight: 22 }}>
              {words}
            </AppText>
          )}
          {came.length === 0 ? null : <CameTrue wishes={came} t={props.t} />}
        </View>
      )}
    </Pressable>
  );
}

/**
 * What of the letter came true, by the person's own answers (owner's pick,
 * 2026-12-22, board LetterCameThread). Only that: the thread is what there
 * was, not a list of what is still owed.
 *
 * It is the foot of the letter's own card, on the ground that lights the same
 * words on the letter's page (owner's word, 2026-12-23: as plain lines under
 * the card it ran together with the letter and the reply).
 */
function CameTrue(props: { readonly wishes: readonly LetterWish[]; readonly t: Translate }): React.JSX.Element {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();

  return (
    <View
      style={{
        gap: 2,
        backgroundColor: theme.palette.accentSoft,
        paddingTop: 10,
        paddingBottom: 12,
        paddingHorizontal: 14,
      }}
    >
      <AppText variant="body" style={{ fontFamily: fonts.strong, fontSize: 15, lineHeight: 22 }}>
        {props.t('letter.wishCameTrue')}
      </AppText>
      {props.wishes.map((wish) => (
        // The check says what the heading already said, so a screen reader hears only the words.
        <View key={wish.id} accessible accessibilityLabel={wish.text} style={{ flexDirection: 'row', gap: 8 }}>
          {/* As tall as one line of the words, so the check stays level with the first of them at any text size. */}
          <View style={{ height: 22 * fontScale, justifyContent: 'center' }}>
            <Icon name="check" size={16} color="ink" />
          </View>
          <AppText variant="body" style={{ flex: 1, fontSize: 15, lineHeight: 22 }}>
            {wish.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** A letter not opened yet. A sealed one is only its days; one whose day has come is opened from here. */
function WaitingLetter(props: {
  readonly letter: Extract<ThreadLetter, { readonly state: 'sealed' | 'due' }>;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpen: (id: string) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { letter, t } = props;
  const title = letterDay(letter.writtenAt, props.locale);

  if (letter.state === 'sealed') {
    return <Dates title={title} meta={t('letter.metaSealed', { date: letterDay(letter.opensOn, props.locale) })} />;
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${t('letter.metaDue')}`}
      accessibilityHint={t('letter.open')}
      onPress={() => {
        props.onOpen(letter.id);
      }}
      style={({ pressed }) => ({ gap: 12, alignItems: 'flex-start', opacity: pressed ? 0.6 : 1 })}
    >
      <Dates title={title} meta={t('letter.metaDue')} />
      <View
        style={{
          borderWidth: 1.5,
          borderColor: theme.palette.ink,
          borderRadius: theme.radii.pill,
          paddingVertical: 10,
          paddingHorizontal: 18,
        }}
      >
        <AppText variant="secondary">{t('letter.open')}</AppText>
      </View>
    </Pressable>
  );
}

function Dates(props: {
  readonly title: string;
  readonly meta: string;
  /** How it was written, as a mark instead of a word (owner's word, 2026-12-23); a screen reader still says the word. */
  readonly mark?: { readonly icon: 'mic' | 'edit-3'; readonly says: string };
}): React.JSX.Element {
  return (
    <View style={{ gap: 2, paddingTop: 2 }}>
      <AppText variant="body" style={{ fontSize: 16, lineHeight: 24, fontFamily: fonts.strong }}>
        {props.title}
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        {props.mark === undefined ? null : (
          <View accessible accessibilityLabel={props.mark.says}>
            <Icon name={props.mark.icon} size={13} color="inkFaint" />
          </View>
        )}
        <AppText
          variant="secondary"
          color="inkFaint"
          style={{ flexShrink: 1, fontSize: 13, lineHeight: 19, letterSpacing: 0 }}
        >
          {props.meta}
        </AppText>
      </View>
    </View>
  );
}

/** What was said back to a letter: its day and its first words. */
function Reply(props: {
  readonly entry: MoodEntry;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onOpenEntry: (entry: MoodEntry) => void;
}): React.JSX.Element {
  const { entry, t } = props;
  const words = quoted(entry.cleanTranscript, t);
  const title = t('letter.threadReply', { date: letterDay(entry.createdAt, props.locale) });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={words === null ? title : `${title}, ${words}`}
      onPress={() => {
        props.onOpenEntry(entry);
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        gap: 8,
        minHeight: 44,
        paddingLeft: 6,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View style={{ paddingTop: 2 }}>
        <Icon name="corner-down-right" size={16} color="inkFaint" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="secondary" color="inkFaint" style={{ fontSize: 13, lineHeight: 19, letterSpacing: 0 }}>
          {title}
        </AppText>
        {words === null ? null : (
          <AppText variant="body" style={{ fontSize: 15, lineHeight: 22 }}>
            {words}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}
