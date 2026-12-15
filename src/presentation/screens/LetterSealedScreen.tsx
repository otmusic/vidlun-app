import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import type { Locale, Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { during, Envelope, flapLayers, SPRING_EASING } from '../components/Envelope';
import { lengthOnCard } from '../components/recordingLength';
import { useTheme } from '../theme/ThemeProvider';
import { letterDay } from './letterWords';
import { Screen } from './Screen';

/*
 * The sealing, in milliseconds (canvas board LetterCloseAnim, 2026-12-15):
 * the letter goes down into the envelope, the flap comes over it, the seal
 * lands, and then the day it opens is said.
 */
const SHEET_DOWN = [0, 1200] as const;
const FLAP_DOWN = [1200, 1900] as const;
const SEAL_ON = [1900, 2400] as const;
const WORDS_IN = [2300, 2900] as const;
const DONE = WORDS_IN[1];
/** How far above its place the letter waits while its words are being recognised. */
const SHEET_RAISED = -96;

/**
 * After "Done": the letter sealed on screen. While the take is still being
 * recognised the letter waits over the open envelope; once it is sealed, it
 * goes in and the envelope closes. A tap finishes it at once, and Reduce
 * Motion shows it sealed without the movement.
 *
 * The words and the button are laid out from the first frame and only
 * shown later, so the envelope never moves when they appear.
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

    const timer = setTimeout(feel, SEAL_ON[0]);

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
        <View style={{ marginBottom: 32 }}>
          <Envelope
            voice={props.durationMs !== null}
            layers={{
              flapBehind: flap.behind,
              flapFront: flap.front,
              sheet: { transform: [{ translateY: during(time, SHEET_DOWN[0], SHEET_DOWN[1], [SHEET_RAISED, 0]) }] },
              seal: {
                opacity: during(time, SEAL_ON[0], SEAL_ON[1], [0, 1], SPRING_EASING),
                transform: [{ scale: during(time, SEAL_ON[0], SEAL_ON[1], [0.4, 1], SPRING_EASING) }],
              },
            }}
          />
        </View>
        <Animated.View
          accessibilityElementsHidden={!finished}
          importantForAccessibility={finished ? 'auto' : 'no-hide-descendants'}
          style={{
            alignItems: 'center',
            gap: 12,
            opacity: shown,
            transform: [{ translateY: during(time, WORDS_IN[0], WORDS_IN[1], [8, 0]) }],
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
