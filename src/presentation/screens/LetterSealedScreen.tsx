import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, useWindowDimensions } from 'react-native';

import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { during, Envelope, ENVELOPE_HEIGHT, flapLayers } from '../components/Envelope';
import { lengthOnCard } from '../components/recordingLength';
import { useTheme } from '../theme/ThemeProvider';
import { letterDay } from './letterWords';
import { Screen } from './Screen';

/*
 * The sealing, in milliseconds (canvas board LetterCloseAnim): the letter
 * goes down into the envelope, the flap comes over it, a wax seal is pressed
 * onto its point, and the envelope flies up and away before the day it
 * opens is said. Quicker since 2026-12-17, the seal and the flight added
 * the same day (owner's word).
 */
const SHEET_DOWN = [0, 650] as const;
const FLAP_DOWN = [600, 1050] as const;
const STAMP = [1100, 1500] as const;
/** The moment the seal meets the paper: felt, and the envelope gives under it. */
const STAMP_LANDS = 1290;
const FLY = [1750, 2400] as const;
const WORDS_IN = [2150, 2650] as const;
const DONE = WORDS_IN[1];
/** How far above its place the letter waits while its words are being recognised. */
const SHEET_RAISED = -96;
/** The envelope's room above the words (its height, its margin and the gap), halved: the words rise into the middle it leaves. */
const ENVELOPE_ROOM = ENVELOPE_HEIGHT + 32 + 14;
const WORDS_RISE = -ENVELOPE_ROOM / 2;
/** Taking off: slow at first, then gone. */
const TAKE_OFF = Easing.bezier(0.5, 0, 0.75, 0);
/** A stamp comes down faster as it nears the paper. */
const PRESS = Easing.in(Easing.quad);

/**
 * After "Done": the letter sealed on screen. While the take is still being
 * recognised the letter waits over the open envelope; once it is sealed, it
 * goes in, the envelope closes under a wax seal and flies away. A tap
 * finishes it at once, and Reduce Motion shows the end without the
 * movement.
 *
 * The words and the button are laid out from the first frame and only
 * shown later, so the envelope never moves when they appear; the words
 * rise into the middle the envelope has left.
 */
export function LetterSealedScreen(props: {
  readonly opensOn: Date;
  /** The take's length; null for a typed letter. */
  readonly durationMs: number | null;
  /** False while the words are being recognised. */
  readonly sealed: boolean;
  readonly locale: Locale;
  readonly t: Translate;
  /** The seal landed: felt as well as seen. */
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

    const timer = setTimeout(feel, STAMP_LANDS);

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
            inputRange: [STAMP_LANDS, STAMP_LANDS + 70, STAMP_LANDS + 260],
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
  const stamp = {
    opacity: during(time, STAMP[0], STAMP[0] + 90, [0, 1]),
    transform: [
      { translateY: during(time, STAMP[0], STAMP_LANDS, [-34, 0], PRESS) },
      {
        scale: time.interpolate({
          inputRange: [STAMP[0], STAMP_LANDS, STAMP_LANDS + 90, STAMP[1]],
          outputRange: [1.55, 0.9, 1.05, 1],
          extrapolate: 'clamp',
        }),
      },
    ],
  };
  const kicker =
    props.durationMs === null
      ? t('letter.kicker')
      : t('letter.kickerLength', { length: lengthOnCard(props.durationMs) });

  return (
    <Screen>
      <Pressable
        accessible={false}
        onPress={skip}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}
      >
        <Animated.View style={[{ marginBottom: 32 }, flight]}>
          <Envelope
            voice={props.durationMs !== null}
            layers={{
              flapBehind: flap.behind,
              flapFront: flap.front,
              sheet: { transform: [{ translateY: during(time, SHEET_DOWN[0], SHEET_DOWN[1], [SHEET_RAISED, 0]) }] },
              seal: stamp,
            }}
          />
        </Animated.View>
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
          <AppText variant="caption" color="inkFaint" align="center">
            {kicker}
          </AppText>
          <AppText variant="display" align="center">
            {t('letter.opensOnTitle', { date: letterDay(props.opensOn, props.locale) })}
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
