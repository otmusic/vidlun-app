import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Pressable, ScrollView, View, type LayoutRectangle, type ViewStyle } from 'react-native';

import { shareAt } from '@/application/use-cases/FindSpokenMoment';
import type { LetterDay } from '@/application/use-cases/GetLetterDay';
import type { EmotionVocabulary } from '@/domain/entities/EmotionVocabulary';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { SpeechSpan } from '@/domain/ports/ISpeechTimeline';
import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { TapTarget } from '../components/Button';
import { EntryCard } from '../components/EntryCard';
import { EntryRow, SwipeGroup } from '../components/EntryRow';
import {
  during,
  Envelope,
  flapLayers,
  SHEET,
  Sheet,
  switchAt,
  useEnvelopeColours,
} from '../components/Envelope';
import { Icon, ICON_SIZE } from '../components/Icon';
import { lockLabel } from '../components/LockGlass';
import { Playback } from '../components/Playback';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { WayTile } from '../components/WayTile';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useLargeText } from '../hooks/useLargeText';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { Transcript } from './EntryDetailScreen';
import { letterDay, letterDeleteBodyKey, writtenAgo } from './letterWords';
import { wordAt } from './spokenWord';

/*
 * The opening, in milliseconds (canvas board LetterOpenAnim): the wax seal
 * breaks in two, the flap lifts, the letter comes up out of the envelope
 * and opens out into the page's own card while the envelope drops away.
 * Quicker since 2026-12-17 (owner's word).
 */
const SEAL_OFF = [200, 560] as const;
const FLAP_UP = [520, 1040] as const;
const INTRO_OFF = [580, 980] as const;
const SHEET_UP = [1100, 1620] as const;
const GROW = [1620, 2150] as const;
const SHEET_OFF = [2150, 2350] as const;
const PAGE_IN = [2080, 2400] as const;
const DONE = PAGE_IN[1];
/** The seal's halves part: a little apart, a little turned, and down, as wax falls. */
const BREAK = Easing.out(Easing.quad);
/** How far the letter rises out of the envelope before it opens out. */
const SHEET_OUT = -120;
/** How far the envelope drops as it goes. */
const SHELL_DROP = 36;

/**
 * A letter to one's future self, opened (owner's word, 2026-12-15): when it
 * was written, its voice with the words under it lit as they are said, and
 * the day it was opened. The first time, on its day, the envelope is opened
 * on screen before the page; a tap goes straight to the page, and Reduce
 * Motion shows the page alone. Under it, the journal on the day it was
 * written (owner's pick, 2026-12-16).
 *
 * Once its voice has played to the end, or a typed letter has been read to
 * its bottom, a card asks what to say to oneself now, by voice or as text
 * (owner's pick, 2026-12-17, canvas board LetterReplyB). It sits between
 * the letter and its day, where the drawing has it.
 */
export function LetterScreen(props: {
  readonly letter: FutureLetter;
  readonly recordingUri: string | null;
  readonly speech: readonly SpeechSpan[] | null;
  /** The day it is opened: the envelope opens first. */
  readonly firstTime: boolean;
  readonly locale: Locale;
  readonly today: Date;
  readonly t: Translate;
  /** The flap lifted: felt as well as seen. */
  readonly onOpening: () => void;
  readonly onDelete: (id: string) => void;
  readonly onBack: () => void;
  /** The journal on the day it was written; null while it is read. */
  readonly day: LetterDay | null;
  /** Whether every entry reads; null while the store has not answered, and nothing of the day shows. */
  readonly readsAll: boolean | null;
  readonly vocabulary: EmotionVocabulary;
  /** Which entries keep their audio and how long it runs; null while unknown. */
  readonly recorded: ReadonlyMap<string, number | null> | null;
  readonly onOpenEntry: (entry: MoodEntry) => void;
  /** The journal narrowed to that week's entries, under a chip naming it. */
  readonly onOpenWeek: (label: string, entryIds: readonly string[]) => void;
  readonly onOpenSubscription: () => void;
  readonly onDeleteEntry: (id: string) => void;
  /** Heard to the end or read to the bottom: the invitation to answer is shown. */
  readonly heard: boolean;
  readonly onHeard: () => void;
  /** "By voice" or "As text" in the invitation: an ordinary entry, tied to the letter. */
  readonly onReply: (by: 'voice' | 'text') => void;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { t, letter, onOpening } = props;
  const time = useRef(new Animated.Value(0)).current;
  const [opening, setOpening] = useState(props.firstTime && !theme.reduceMotion);
  const rootRef = useRef<View>(null);
  const cardRef = useRef<View>(null);
  const [envelopeAt, setEnvelopeAt] = useState<LayoutRectangle | null>(null);
  const [card, setCard] = useState<LayoutRectangle | null>(null);
  const colours = useEnvelopeColours();
  /* Where a typed letter's bottom edge is, against how far the page is scrolled. */
  const letterBottom = useRef<number | null>(null);
  const scrolled = useRef(0);
  const viewport = useRef(0);
  const replyIn = useRef(new Animated.Value(props.heard ? 1 : 0)).current;
  const { heard, onHeard } = props;
  const typed = props.recordingUri === null;

  /*
   * A typed letter is read once its last line is on screen, above the tab
   * bar: at once for a short one, as soon as the envelope is out of the way.
   */
  const checkRead = (): void => {
    if (heard || !typed || opening || letterBottom.current === null || viewport.current === 0) {
      return;
    }

    if (scrolled.current + viewport.current - TAB_BAR_ROOM >= letterBottom.current) {
      onHeard();
    }
  };

  useEffect(checkRead, [opening]);

  /* The card fades in where it appears; nothing slides (§7.5). */
  useEffect(() => {
    if (heard) {
      Animated.timing(replyIn, {
        toValue: 1,
        duration: theme.reduceMotion ? 0 : 320,
        easing: Easing.bezier(0.2, 0.9, 0.3, 1),
        useNativeDriver: true,
      }).start();
    }
  }, [heard, replyIn, theme.reduceMotion]);

  useEffect(() => {
    if (!opening) {
      return;
    }

    // Felt as the seal breaks.
    const timer = setTimeout(onOpening, SEAL_OFF[0]);

    Animated.timing(time, { toValue: DONE, duration: DONE, easing: Easing.linear, useNativeDriver: true }).start(
      () => {
        setOpening(false);
      },
    );

    return () => {
      clearTimeout(timer);
      time.stopAnimation();
    };
    // Once, as the page opens: the timeline runs on its own from here.
  }, []);

  /* Where the card is, against the overlay, for the letter to open out into it exactly. */
  const measureCard = (): void => {
    const root = rootRef.current;
    const target = cardRef.current;

    if (root === null || target === null) {
      return;
    }

    root.measureInWindow((rootX, rootY) => {
      target.measureInWindow((x, y, width, height) => {
        setCard({ x: x - rootX, y: y - rootY, width, height });
      });
    });
  };

  const skip = (): void => {
    time.stopAnimation();
    time.setValue(DONE);
    setOpening(false);
  };

  const confirmDelete = (): void => {
    Alert.alert(t('letter.deleteTitle'), t(letterDeleteBodyKey(letter)), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('letter.delete'),
        style: 'destructive',
        onPress: () => {
          props.onDelete(letter.id);
        },
      },
    ]);
  };

  const flap = flapLayers(time, FLAP_UP[0], FLAP_UP[1], false);
  const shell = {
    opacity: during(time, GROW[0], GROW[1], [1, 0]),
    transform: [{ translateY: during(time, GROW[0], GROW[1], [0, SHELL_DROP]) }],
  };
  // A fade and no movement, so the card the letter opens into is where it was measured.
  const page = opening ? { opacity: during(time, PAGE_IN[0], PAGE_IN[1], [0, 1]) } : null;
  const openedOn = letter.openedAt ?? props.today;

  return (
    <View ref={rootRef} style={{ flex: 1, backgroundColor: theme.palette.canvas }}>
      <Animated.View style={[{ flex: 1 }, page]}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM, gap: 14 }}
          onLayout={(event) => {
            viewport.current = event.nativeEvent.layout.height;
            checkRead();
          }}
          onScroll={(event) => {
            scrolled.current = event.nativeEvent.contentOffset.y;
            checkRead();
          }}
          scrollEventThrottle={100}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <BackButton t={t} onPress={props.onBack} />
            <AppText variant="secondary" color="ink" style={{ fontFamily: fonts.strong }}>
              {t('letter.kicker')}
            </AppText>
            <TapTarget onPress={confirmDelete} accessibilityLabel={t('letter.deleteTitle')}>
              <Icon name="trash-2" size={ICON_SIZE.action} color="danger" />
            </TapTarget>
          </View>
          <AppText variant="caption" color="inkFaint" style={{ marginTop: 8 }}>
            {t('letter.writtenAgo', { ago: writtenAgo(letter.writtenAt, props.today, props.locale, t) })}
          </AppText>
          <AppText variant="display" style={{ marginBottom: 6 }}>
            {letterDay(letter.writtenAt, props.locale)}
          </AppText>
          <View
            ref={cardRef}
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout;

              letterBottom.current = y + height;
              measureCard();
              checkRead();
            }}
            collapsable={false}
          >
            {props.recordingUri === null ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: theme.palette.line,
                  borderRadius: 26,
                  backgroundColor: theme.palette.paper,
                  paddingVertical: 16,
                  paddingHorizontal: 18,
                }}
              >
                <AppText variant="quote">{letter.text}</AppText>
              </View>
            ) : (
              <Playback
                uri={props.recordingUri}
                t={t}
                tint={theme.palette.ink}
                onEnded={onHeard}
                footer={
                  letter.text.length === 0
                    ? undefined
                    : (place) => (
                        // The player draws the line over its footer itself.
                        <Transcript
                          text={letter.text}
                          found={[]}
                          spoken={
                            place.under && props.speech !== null
                              ? wordAt(letter.text, shareAt(place.atMs, props.speech))
                              : null
                          }
                          spokenColor={theme.palette.accentSoft}
                        />
                      )
                }
              />
            )}
          </View>
          <AppText variant="secondary" color="inkFaint" style={{ fontSize: 13, lineHeight: 19 }}>
            {t('letter.openedOn', { date: letterDay(openedOn, props.locale) })}
          </AppText>
          {!heard ? null : (
            <Animated.View style={{ opacity: replyIn }}>
              <ReplyCard t={t} onReply={props.onReply} />
            </Animated.View>
          )}
          {props.day === null || props.readsAll === null ? null : (
            <ThatDay
              day={props.day}
              readsAll={props.readsAll}
              vocabulary={props.vocabulary}
              recorded={props.recorded}
              locale={props.locale}
              today={props.today}
              t={t}
              onOpenEntry={props.onOpenEntry}
              onOpenWeek={props.onOpenWeek}
              onOpenSubscription={props.onOpenSubscription}
              onDeleteEntry={props.onDeleteEntry}
            />
          )}
        </ScrollView>
      </Animated.View>

      {!opening ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('letter.open')}
          onPress={skip}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 46,
          }}
        >
          <View
            onLayout={(event) => {
              setEnvelopeAt(event.nativeEvent.layout);
            }}
          >
            <Envelope
              voice={letter.source === 'voice'}
              layers={{
                flapBehind: flap.behind,
                flapFront: flap.front,
                shell,
                sheet: {
                  opacity: switchAt(time, GROW[0], false),
                  transform: [{ translateY: during(time, SHEET_UP[0], SHEET_UP[1], [0, SHEET_OUT]) }],
                },
                sealHalves: { left: sealHalf(time, -1), right: sealHalf(time, 1) },
              }}
            />
          </View>
          <Animated.View
            style={{ alignItems: 'center', gap: 12, opacity: during(time, INTRO_OFF[0], INTRO_OFF[1], [1, 0]) }}
          >
            <AppText variant="caption" color="inkFaint" align="center">
              {t('letter.kicker')}
            </AppText>
            <AppText variant="display" align="center">
              {t('letter.fromYou')}
            </AppText>
            <AppText variant="body" color="inkSoft" align="center">
              {t('letter.writtenOn', { date: letterDay(letter.writtenAt, props.locale) })}
            </AppText>
          </Animated.View>

          {envelopeAt === null ? null : (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: envelopeAt.x + SHEET.left,
                top: envelopeAt.y + SHEET.top,
                opacity: Animated.multiply(switchAt(time, GROW[0], true), during(time, SHEET_OFF[0], SHEET_OFF[1], [1, 0])),
                transform: grownInto(time, envelopeAt, card),
              }}
            >
              <Sheet colours={colours} voice={letter.source === 'voice'} />
            </Animated.View>
          )}
        </Pressable>
      )}
    </View>
  );
}

/**
 * "What do you say to yourself now?" with the two ways to say it, as in "How
 * do you want to write it?" but smaller, and a line saying where the answer
 * goes (owner's words, 2026-12-17).
 */
function ReplyCard(props: {
  readonly t: Translate;
  readonly onReply: (by: 'voice' | 'text') => void;
}): React.JSX.Element {
  const theme = useTheme();
  const large = useLargeText();
  const { t } = props;

  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: theme.radii.card,
        backgroundColor: theme.palette.paper,
        paddingTop: 18,
        paddingHorizontal: 20,
        paddingBottom: 20,
        gap: 14,
      }}
    >
      <View accessibilityRole="header">
        <AppText variant="display" style={{ fontSize: 18, lineHeight: 23, letterSpacing: -0.3 }}>
          {t('letter.replyTitle')}
        </AppText>
      </View>
      <View style={{ flexDirection: large ? 'column' : 'row', gap: 12 }}>
        <WayTile
          compact
          icon="mic"
          solid
          label={t('letter.byVoice')}
          onPress={() => {
            props.onReply('voice');
          }}
        />
        <WayTile
          compact
          icon="edit-3"
          solid={false}
          label={t('letter.byText')}
          onPress={() => {
            props.onReply('text');
          }}
        />
      </View>
      <AppText variant="secondary" color="inkSoft" style={{ fontSize: 14, lineHeight: 21 }}>
        {t('letter.replyNote')}
      </AppText>
    </View>
  );
}

/**
 * The journal on the day the letter was written (owner's pick, 2026-12-16,
 * canvas board LetterThenC): that day's entries as the journal's own cards,
 * the morning's first, and the rest of the week a tap away. The letter is
 * read by nothing, so what that time was like comes from the entries around
 * it. Without the subscription the cards are locked as in the journal
 * (board LetterThenCFree), while the letter itself always reads.
 *
 * A day without entries in a week with some is not drawn: it keeps only the
 * way to the week. A week without entries shows nothing at all.
 */
function ThatDay(props: {
  readonly day: LetterDay;
  readonly readsAll: boolean;
  readonly vocabulary: EmotionVocabulary;
  readonly recorded: ReadonlyMap<string, number | null> | null;
  readonly locale: Locale;
  readonly today: Date;
  readonly t: Translate;
  readonly onOpenEntry: (entry: MoodEntry) => void;
  readonly onOpenWeek: (label: string, entryIds: readonly string[]) => void;
  readonly onOpenSubscription: () => void;
  readonly onDeleteEntry: (id: string) => void;
}): React.JSX.Element | null {
  const { day, t } = props;

  if (day.weekEntryIds.length === 0) {
    return null;
  }

  const locked = (id: string): boolean => !props.readsAll && !day.openUnpaid.has(id);
  const anyLocked = day.entries.some((entry) => locked(entry.id));
  const weekLink =
    day.weekEntryIds.length > day.entries.length ? (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          props.onOpenWeek(
            t('letter.weekFocus', {
              date: day.weekStart.toLocaleDateString(props.locale, { day: 'numeric', month: 'long', year: 'numeric' }),
            }),
            day.weekEntryIds,
          );
        }}
        style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
      >
        <AppText variant="label">{`${t(day.entries.length === 0 ? 'letter.thatWeekOnly' : 'letter.thatWeek')} ›`}</AppText>
      </Pressable>
    ) : null;

  if (day.entries.length === 0) {
    return weekLink;
  }

  return (
    // One swiped-open locked card at a time, as in the journal.
    <SwipeGroup>
      <View style={{ gap: 12, marginTop: 10 }}>
        <View accessibilityRole="header">
          <AppText variant="display" style={{ fontSize: 18, lineHeight: 23, letterSpacing: -0.3 }}>
            {t('letter.thatDay')}
          </AppText>
        </View>
        {day.entries.map((entry) =>
          locked(entry.id) ? (
            <EntryRow
              key={entry.id}
              entry={entry}
              vocabulary={props.vocabulary}
              locale={props.locale}
              today={props.today}
              t={t}
              onOpen={props.onOpenSubscription}
              onDelete={props.onDeleteEntry}
              lockedHint={t('subs.entryLocked')}
            />
          ) : (
            <EntryCard
              key={entry.id}
              entry={entry}
              vocabulary={props.vocabulary}
              locale={props.locale}
              today={props.today}
              t={t}
              hasAudio={props.recorded?.has(entry.id)}
              audioMs={props.recorded?.get(entry.id)}
              onOpen={() => {
                props.onOpenEntry(entry);
              }}
            />
          ),
        )}
        {anyLocked ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={lockLabel(t)}
            onPress={props.onOpenSubscription}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
          >
            <Icon name="lock" size={16} color="inkFaint" />
            <AppText variant="secondary" color="inkFaint" style={{ flexShrink: 1 }}>
              {t('subs.lockedLine')}
            </AppText>
          </Pressable>
        ) : null}
        {weekLink}
      </View>
    </SwipeGroup>
  );
}

/** One half of the broken seal, `side` -1 for the left and 1 for the right. */
function sealHalf(time: Animated.Value, side: -1 | 1): Animated.WithAnimatedValue<ViewStyle> {
  return {
    opacity: during(time, SEAL_OFF[0] + 120, SEAL_OFF[1], [1, 0]),
    transform: [
      { translateX: during(time, SEAL_OFF[0], SEAL_OFF[1], [0, side * 10], BREAK) },
      { translateY: during(time, SEAL_OFF[0], SEAL_OFF[1], [0, 7], Easing.in(Easing.quad)) },
      {
        rotate: time.interpolate({
          inputRange: [SEAL_OFF[0], SEAL_OFF[1]],
          outputRange: ['0deg', `${String(side * 16)}deg`],
          easing: BREAK,
          extrapolate: 'clamp',
        }),
      },
    ],
  };
}

/**
 * The letter out of the envelope opening out into the card: from where it
 * rose to, onto the card's middle and to the card's size. Without the card
 * measured yet it only rises, and fades where it is.
 */
function grownInto(
  time: Animated.Value,
  envelopeAt: LayoutRectangle,
  card: LayoutRectangle | null,
): Animated.WithAnimatedArray<
  { translateX: Animated.AnimatedInterpolation<number> } | { translateY: Animated.AnimatedInterpolation<number> } | { scaleX: Animated.AnimatedInterpolation<number> } | { scaleY: Animated.AnimatedInterpolation<number> }
> {
  const startX = envelopeAt.x + SHEET.left + SHEET.width / 2;
  const startY = envelopeAt.y + SHEET.top + SHEET.height / 2;
  const dx = card === null ? 0 : card.x + card.width / 2 - startX;
  const dy = card === null ? SHEET_OUT : card.y + card.height / 2 - startY;
  const sx = card === null ? 1 : card.width / SHEET.width;
  const sy = card === null ? 1 : card.height / SHEET.height;

  return [
    { translateX: during(time, GROW[0], GROW[1], [0, dx]) },
    { translateY: during(time, GROW[0], GROW[1], [SHEET_OUT, dy]) },
    { scaleX: during(time, GROW[0], GROW[1], [1, sx]) },
    { scaleY: during(time, GROW[0], GROW[1], [1, sy]) },
  ];
}
