import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Pressable, ScrollView, View, type LayoutRectangle } from 'react-native';

import { shareAt } from '@/application/use-cases/FindSpokenMoment';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import type { LetterWish } from '@/domain/entities/LetterWish';
import type { SpeechSpan } from '@/domain/ports/ISpeechTimeline';
import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button, TapTarget } from '../components/Button';
import {
  during,
  Envelope,
  EnvelopeShadow,
  flapLayers,
  SHEET,
  Sheet,
  switchAt,
} from '../components/Envelope';
import { FadeIn } from '../components/FadeIn';
import { Icon, ICON_SIZE } from '../components/Icon';
import { LetterFoot, LetterHeader, type LetterPlace } from '../components/LetterPage';
import { LetterText } from '../components/LetterText';
import { LetterWishes } from '../components/LetterWishes';
import { Playback, type PlaybackPlace } from '../components/Playback';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTryAgain } from '../hooks/useTryAgain';
import { useTheme } from '../theme/ThemeProvider';
import { Transcript } from './EntryDetailScreen';
import { letterDay, letterDeleteBody, writtenAgo } from './letterWords';
import { wishInLetter, wishOpen, type OpenWish, type WishesFace } from './letterWishes';
import { wordAt } from './spokenWord';

/*
 * The opening, in milliseconds (canvas board LetterOpenAnim): the envelope
 * opens its eyes, the flap lifts, the letter comes up out of it and opens
 * out into the page's own card while the envelope drops away. Quicker since
 * 2026-12-17; it wakes where a wax seal broke until 2026-12-24 (owner's
 * words).
 */
const WAKES = 300;
const FLAP_UP = [520, 1040] as const;
const INTRO_OFF = [580, 980] as const;
const SHEET_UP = [1100, 1620] as const;
const GROW = [1620, 2150] as const;
const SHEET_OFF = [2150, 2350] as const;
const PAGE_IN = [2080, 2400] as const;
const DONE = PAGE_IN[1];
/** How far the letter rises out of the envelope before it opens out. */
const SHEET_OUT = -120;
/** How far the envelope drops as it goes. */
const SHELL_DROP = 36;

/**
 * A letter to one's future self, opened (owner's word, 2026-12-15): when it
 * was written, its voice with the words under it lit as they are said, and
 * the day it was opened. The first time, on its day, the envelope is opened
 * on screen before the page; a tap goes straight to the page, and Reduce
 * Motion shows the page alone. The journal of the day it was written stood
 * under it from 2026-12-16 until the owner took it off on 2026-12-22.
 *
 * What the letter wished for is in its own card, under its words (owner's
 * pick, 2026-12-22, canvas board LetterOneA1): there as it opens, the wish
 * being asked about lit where the letter says it. The reply and the next
 * letter are pages of their own (owner's word, 2026-12-24: under the letter
 * their buttons got lost), behind a button at the foot of the screen, there
 * however long the letter is. A letter without goals has it once the voice
 * has played to the end or the words have been read to the bottom.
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
  /** The envelope woke: felt as well as seen. */
  readonly onOpening: () => void;
  readonly onDelete: (id: string) => void;
  readonly onBack: () => void;
  /** The page after this one is over it: the voice stops, and the letter stays as it was left. */
  readonly covered: boolean;
  /** Heard to the end or read to the bottom. */
  readonly heard: boolean;
  readonly onHeard: () => void;
  /** What the letter wished for; null where there is nothing to say about it. */
  readonly wishes: WishesFace | null;
  /** Reads the letter for them again: "Try again", and by itself while there is no internet. */
  readonly onReadWishes: () => void;
  readonly onAnswerWish: (wishId: string, answer: NonNullable<LetterWish['answer']>) => void;
  readonly onAddWish: () => void;
  readonly place: LetterPlace;
  /** "Next", to the reply; null while it is not offered yet. */
  readonly onOnward: (() => void) | null;
}): React.JSX.Element {
  const theme = useTheme();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { t, letter, onOpening, onOnward } = props;
  const time = useRef(new Animated.Value(0)).current;
  const [opening, setOpening] = useState(props.firstTime && !theme.reduceMotion);
  const rootRef = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const cardRef = useRef<View>(null);
  const [envelopeAt, setEnvelopeAt] = useState<LayoutRectangle | null>(null);
  const [card, setCard] = useState<LayoutRectangle | null>(null);
  /* Where the card is on the page, and where in it a typed letter's words end. */
  const cardAt = useRef<{ readonly top: number; readonly end: number } | null>(null);
  const wordsEnd = useRef<number | null>(null);
  const folded = useRef(false);
  const scrolled = useRef(0);
  const viewport = useRef(0);
  const { heard, onHeard } = props;
  const typed = props.recordingUri === null;
  const { wishes } = props;
  useTryAgain(wishes?.waiting === 'offline', props.onReadWishes);

  /* How much of the page's foot is covered: the button has a strip of its own, the tab bar floats over the page. */
  const foot = onOnward === null ? TAB_BAR_ROOM : 0;

  const [whole, setWhole] = useState(false);
  const showWhole = useCallback(() => {
    setWhole(true);
  }, []);
  const noteFolded = useCallback((now: boolean) => {
    folded.current = now;
  }, []);
  const [open, setOpen] = useState<OpenWish>('first');
  const openWish = wishes === null ? null : wishOpen(wishes.wishes, open);
  /* The letter is opening out into the card: where that is no longer changes under it. */
  const growing = useRef(false);

  /*
   * A typed letter is read once its last line is on screen, above the tab
   * bar: at once for a short one, as soon as the envelope is out of the way.
   * A long one left folded is done with where its card ends.
   */
  const checkRead = (): void => {
    if (heard || !typed || opening || cardAt.current === null || wordsEnd.current === null || viewport.current === 0) {
      return;
    }

    const end = folded.current ? cardAt.current.end : cardAt.current.top + wordsEnd.current;

    if (scrolled.current + viewport.current - foot >= end) {
      onHeard();
    }
  };

  useEffect(checkRead, [opening]);

  useEffect(() => {
    if (!opening) {
      return;
    }

    // Felt as it wakes.
    const timer = setTimeout(onOpening, WAKES);
    const settled = setTimeout(() => {
      growing.current = true;
    }, GROW[0]);

    Animated.timing(time, { toValue: DONE, duration: DONE, easing: Easing.linear, useNativeDriver: true }).start(
      () => {
        setOpening(false);
      },
    );

    return () => {
      clearTimeout(timer);
      clearTimeout(settled);
      time.stopAnimation();
    };
    // Once, as the page opens: the timeline runs on its own from here.
  }, []);

  /* Where the card is, against the overlay, for the letter to open out into it exactly. */
  const measureCard = (): void => {
    const root = rootRef.current;
    const target = cardRef.current;

    if (root === null || target === null || growing.current) {
      return;
    }

    root.measureInWindow((rootX, rootY) => {
      target.measureInWindow((x, y, width, height) => {
        setCard({ x: x - rootX, y: y - rootY, width, height });
      });
    });
  };

  /* Scrolls just enough for all of a row to stand clear of the page's foot, and never its top away. */
  const bringUp = (row: View): void => {
    rootRef.current?.measureInWindow((_, rootY) => {
      row.measureInWindow((_x, y, _width, height) => {
        const hidden = y - rootY + height + 14 - (viewport.current - foot);
        const by = Math.min(hidden, y - rootY - top);

        if (by > 0) {
          scroll.current?.scrollTo({ y: scrolled.current + by, animated: !theme.reduceMotion });
        }
      });
    });
  };

  const skip = (): void => {
    time.stopAnimation();
    time.setValue(DONE);
    setOpening(false);
  };

  const confirmDelete = (): void => {
    Alert.alert(t('letter.deleteTitle'), letterDeleteBody(letter, t), [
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
    transform: [
      { translateY: during(time, GROW[0], GROW[1], [0, SHELL_DROP]) },
      // It starts a little as it wakes; the letter is still out of sight inside it.
      {
        scale: time.interpolate({
          inputRange: [WAKES, WAKES + 90, WAKES + 220],
          outputRange: [1, 1.035, 1],
          extrapolate: 'clamp',
        }),
      },
    ],
  };
  // A fade and no movement, so the card the letter opens into is where it was measured.
  const page = opening ? { opacity: during(time, PAGE_IN[0], PAGE_IN[1], [0, 1]) } : null;
  const openedOn = letter.openedAt ?? props.today;

  /*
   * The letter's words, then what of it came true. While the voice plays, the
   * word being said is the one lit, and a folded text opens for it.
   */
  const inside = (place: PlaybackPlace | null): React.JSX.Element => {
    const following = place !== null && place.under && props.speech !== null;

    return (
      <>
        <View
          onLayout={(event) => {
            const { y, height } = event.nativeEvent.layout;

            wordsEnd.current = y + height;
            checkRead();
          }}
        >
          <LetterText
            length={letter.text.length}
            whole={whole}
            onWhole={showWhole}
            following={following}
            onFolded={noteFolded}
            t={t}
          >
            <Transcript
              text={letter.text}
              found={following ? [] : wishInLetter(letter.text, openWish)}
              spoken={
                following && props.speech !== null ? wordAt(letter.text, shareAt(place.atMs, props.speech)) : null
              }
              spokenColor={theme.palette.accentSoft}
            />
          </LetterText>
        </View>
        {wishes === null ? null : (
          <LetterWishes
            face={wishes}
            t={t}
            open={open}
            onOpen={setOpen}
            onAnswer={props.onAnswerWish}
            onAdd={props.onAddWish}
            onRetry={props.onReadWishes}
            onOpened={bringUp}
          />
        )}
      </>
    );
  };

  return (
    <View ref={rootRef} style={{ flex: 1, backgroundColor: theme.palette.canvas }}>
      <Animated.View style={[{ flex: 1 }, page]}>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: onOnward === null ? TAB_BAR_ROOM : 24, gap: 14 }}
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
          <LetterHeader
            t={t}
            title={t('letter.pageTitle')}
            place={props.place}
            onBack={props.onBack}
            action={
              <TapTarget onPress={confirmDelete} accessibilityLabel={t('letter.deleteTitle')}>
                <Icon name="trash-2" size={ICON_SIZE.action} color="danger" />
              </TapTarget>
            }
          />
          <AppText variant="caption" color="inkFaint">
            {t('letter.writtenAgo', { ago: writtenAgo(letter.writtenAt, props.today, props.locale, t) })}
          </AppText>
          <View style={{ gap: 6, marginBottom: 6 }}>
            <AppText variant="display">{letterDay(letter.writtenAt, props.locale)}</AppText>
            <AppText variant="secondary" color="inkFaint">
              {t('letter.openedOn', { date: letterDay(openedOn, props.locale) })}
            </AppText>
          </View>
          <View
            ref={cardRef}
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout;

              cardAt.current = { top: y, end: y + height };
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
                  paddingHorizontal: 16,
                  gap: 14,
                }}
              >
                {inside(null)}
              </View>
            ) : (
              <Playback
                uri={props.recordingUri}
                t={t}
                tint={theme.palette.ink}
                covered={props.covered}
                onEnded={onHeard}
                // The player draws the line over its footer itself.
                footer={letter.text.length === 0 ? undefined : (place) => <View style={{ gap: 14 }}>{inside(place)}</View>}
              />
            )}
          </View>
        </ScrollView>
        {onOnward === null ? null : (
          <LetterFoot>
            <FadeIn>
              <Button label={t('letter.wishNext')} onPress={onOnward} />
            </FadeIn>
          </LetterFoot>
        )}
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
            <EnvelopeShadow style={{ opacity: during(time, GROW[0], GROW[1], [1, 0]) }} />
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
                asleep: switchAt(time, WAKES, false),
              }}
            />
          </View>
          <Animated.View
            style={{ alignItems: 'center', gap: 12, opacity: during(time, INTRO_OFF[0], INTRO_OFF[1], [1, 0]) }}
          >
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
              <Sheet voice={letter.source === 'voice'} />
            </Animated.View>
          )}
        </Pressable>
      )}
    </View>
  );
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
