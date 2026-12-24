import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, useWindowDimensions, View } from 'react-native';

import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { during, Envelope, ENVELOPE_HEIGHT, EnvelopeShadow, flapLayers, switchAt } from '../components/Envelope';
import { useTheme } from '../theme/ThemeProvider';
import { letterDay } from './letterWords';
import { Screen } from './Screen';

/*
 * The sealing, in milliseconds (canvas board LetterCloseAnim): the letter
 * goes down into the envelope, the flap comes over it, the envelope shuts its
 * eyes, and it flies up and away before the day it opens is said. The flight
 * is of 2026-12-17; the wax seal of that day went on 2026-12-24, when the
 * envelope took the affirmations' style (owner's word).
 */
const SHEET_DOWN = [0, 650] as const;
const FLAP_DOWN = [600, 1050] as const;
/** The flap is down: felt, and the envelope gives under it. */
const CLOSED = FLAP_DOWN[1];
/** A moment after, its eyes shut: it sleeps until its day. */
const SLEEPS = CLOSED + 90;
const FLY = [1700, 2350] as const;
const WORDS_IN = [2100, 2600] as const;
const DONE = WORDS_IN[1];
/** How far above its place the letter waits while its words are being recognised, its foot still in the envelope. */
const SHEET_RAISED = -72;
/** The envelope's room above the words (its height, its margin and the gap), halved: the words rise into the middle it leaves. */
const ENVELOPE_ROOM = ENVELOPE_HEIGHT + 32 + 14;
const WORDS_RISE = -ENVELOPE_ROOM / 2;
/** Taking off: slow at first, then gone. */
const TAKE_OFF = Easing.bezier(0.5, 0, 0.75, 0);

/**
 * After "Done": the letter sealed on screen. While the take is still being
 * recognised the letter waits over the open envelope; once it is sealed, it
 * goes in, the envelope closes, falls asleep and flies away. A tap finishes
 * it at once, and Reduce Motion shows the end without the movement.
 *
 * The words and the button are laid out from the first frame and only
 * shown later, so the envelope never moves when they appear; the words
 * rise into the middle the envelope has left.
 */
export function LetterSealedScreen(props: {
  readonly opensOn: Date;
  /** Spoken rather than typed: the sheet that goes in carries a voice, not lines. */
  readonly voice: boolean;
  /** False while the words are being recognised. */
  readonly sealed: boolean;
  readonly locale: Locale;
  readonly t: Translate;
  /** The envelope closed: felt as well as seen. */
  readonly onSealed: () => void;
  readonly onHome: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  const { t, sealed, onSealed } = props;
  const time = useRef(new Animated.Value(0)).current;
  const [finished, setFinished] = useState(false);
  const sealedFelt = useRef(false);

  useEffect(() => {
    if (!sealed) {
      return;
    }

    const feel = (): void => {
      if (!sealedFelt.current) {
        sealedFelt.current = true;
        onSealed();
      }
    };

    if (theme.reduceMotion) {
      time.setValue(DONE);
      setFinished(true);
      feel();

      return;
    }

    const timer = setTimeout(feel, CLOSED);

    Animated.timing(time, { toValue: DONE, duration: DONE, easing: Easing.linear, useNativeDriver: true }).start(
      () => {
        setFinished(true);
      },
    );

    return () => {
      clearTimeout(timer);
      time.stopAnimation();
    };
  }, [sealed, onSealed, theme.reduceMotion, time]);

  const skip = (): void => {
    if (!sealed || finished) {
      return;
    }

    time.stopAnimation();
    time.setValue(DONE);
    setFinished(true);

    if (!sealedFelt.current) {
      sealedFelt.current = true;
      onSealed();
    }
  };

  const flap = flapLayers(time, FLAP_DOWN[0], FLAP_DOWN[1], true);
  const shown = during(time, WORDS_IN[0], WORDS_IN[1], [0, 1]);
  const lift = FLY[0] + 120;
  // Up from the middle of the screen and past its top edge, whatever the phone.
  const away = -(height / 2 + ENVELOPE_HEIGHT);
  const flight = {
    opacity: during(time, FLY[1] - 260, FLY[1], [1, 0]),
    transform: [
      // A small dip before it goes, as anything does that is about to jump.
      {
        translateY: Animated.add(
          time.interpolate({ inputRange: [FLY[0], lift, lift + 120], outputRange: [0, 8, 0], extrapolate: 'clamp' }),
          during(time, lift, FLY[1], [0, away], TAKE_OFF),
        ),
      },
      {
        scale: Animated.multiply(
          time.interpolate({
            inputRange: [CLOSED, CLOSED + 70, CLOSED + 260],
            outputRange: [1, 0.965, 1],
            extrapolate: 'clamp',
          }),
          during(time, lift, FLY[1], [1, 0.7], TAKE_OFF),
        ),
      },
      {
        rotate: time.interpolate({
          inputRange: [lift, FLY[1]],
          outputRange: ['0deg', '-6deg'],
          easing: TAKE_OFF,
          extrapolate: 'clamp',
        }),
      },
    ],
  };
  /* It stays where the envelope stood, smaller and fainter as that rises: most of what makes it read as leaving the ground. */
  const shadow = {
    opacity: during(time, FLY[0], FLY[0] + 380, [1, 0]),
    transform: [{ scale: during(time, FLY[0], FLY[0] + 380, [1, 0.6]) }],
  };

  return (
    <Screen>
      <Pressable
        accessible={false}
        onPress={skip}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}
      >
        <View style={{ marginBottom: 32 }}>
          <EnvelopeShadow style={shadow} />
          <Animated.View style={flight}>
            <Envelope
              voice={props.voice}
              layers={{
                flapBehind: flap.behind,
                flapFront: flap.front,
                sheet: { transform: [{ translateY: during(time, SHEET_DOWN[0], SHEET_DOWN[1], [SHEET_RAISED, 0]) }] },
                asleep: switchAt(time, SLEEPS, true),
              }}
            />
          </Animated.View>
        </View>
        <Animated.View
          accessibilityElementsHidden={!finished}
          importantForAccessibility={finished ? 'auto' : 'no-hide-descendants'}
          style={{
            alignItems: 'center',
            gap: 12,
            opacity: shown,
            transform: [{ translateY: during(time, WORDS_IN[0], WORDS_IN[1], [WORDS_RISE + 8, WORDS_RISE]) }],
          }}
        >
          <AppText variant="display" align="center">
            {t('letter.title')}
          </AppText>
          {/* The day is what the page is for, so it keeps the full ink over the note. */}
          <AppText variant="lede" align="center">
            {t('letter.sealedUntil', { date: letterDay(props.opensOn, props.locale) })}
          </AppText>
          <AppText variant="body" color="inkSoft" align="center" style={{ maxWidth: 300 }}>
            {t('letter.sealedNote')}
          </AppText>
        </Animated.View>
      </Pressable>
      <Animated.View
        style={{ opacity: shown }}
        pointerEvents={finished ? 'auto' : 'none'}
        accessibilityElementsHidden={!finished}
        importantForAccessibility={finished ? 'auto' : 'no-hide-descendants'}
      >
        <Button label={t('letter.home')} onPress={props.onHome} />
      </Animated.View>
    </Screen>
  );
}
