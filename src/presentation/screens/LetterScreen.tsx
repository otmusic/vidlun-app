import { useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Pressable, ScrollView, View, type LayoutRectangle } from 'react-native';

import { shareAt } from '@/application/use-cases/FindSpokenMoment';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import type { SpeechSpan } from '@/domain/ports/ISpeechTimeline';
import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { TapTarget } from '../components/Button';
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
import { Playback } from '../components/Playback';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { Transcript } from './EntryDetailScreen';
import { letterDay, writtenAgo } from './letterWords';
import { wordAt } from './spokenWord';

/*
 * The opening, in milliseconds (canvas board LetterOpenAnim, 2026-12-15):
 * the seal goes, the flap lifts, the letter comes up out of the envelope and
 * opens out into the page's own card while the envelope drops away.
 */
const SEAL_OFF = [300, 800] as const;
const FLAP_UP = [800, 1600] as const;
const INTRO_OFF = [900, 1500] as const;
const SHEET_UP = [1700, 2500] as const;
const GROW = [2500, 3300] as const;
const SHEET_OFF = [3300, 3600] as const;
const PAGE_IN = [3200, 3700] as const;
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
 * Motion shows the page alone.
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

  useEffect(() => {
    if (!opening) {
      return;
    }

    const timer = setTimeout(onOpening, FLAP_UP[0]);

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
    Alert.alert(t('letter.deleteTitle'), t('letter.deleteBody'), [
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
          <View ref={cardRef} onLayout={measureCard} collapsable={false}>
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
                seal: {
                  opacity: during(time, SEAL_OFF[0], SEAL_OFF[1], [1, 0]),
                  transform: [{ scale: during(time, SEAL_OFF[0], SEAL_OFF[1], [1, 0.6]) }],
                },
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
