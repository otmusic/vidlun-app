import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';

import type { LetterWish } from '@/domain/entities/LetterWish';
import type { Translate } from '@/i18n';

import { useLargeText } from '../hooks/useLargeText';
import { afterWish, answerWord, WISH_ANSWERS, wishOpen, type OpenWish, type WishesFace } from '../screens/letterWishes';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { AppText } from './AppText';
import { FadeIn } from './FadeIn';
import { Icon } from './Icon';

/** The answer is seen taken before the next wish opens; short, so four of them are not a wait. */
const TAKEN_MS = 260;

/**
 * "What has come true?", the lower part of an opened letter's own card (owner's
 * pick, 2026-12-22, canvas boards LetterOneA1-3 and LetterOneStates). The
 * wishes are there with the letter, nothing to start: the first stands open
 * with its four answers, a tap answers it and opens the next, and a row
 * tapped later opens again to change its answer or take the wish away.
 *
 * The answers are words and nothing is added up: no share, no count of what
 * came true and no colour for it, so a wish let go of reads as calmly as one
 * that happened.
 */
export function LetterWishes(props: {
  readonly face: WishesFace;
  readonly t: Translate;
  /** Which wish stands open: held by the page, which lights its words in the letter. */
  readonly open: OpenWish;
  readonly onOpen: (open: OpenWish) => void;
  readonly onAnswer: (wishId: string, answer: NonNullable<LetterWish['answer']>) => void;
  readonly onAdd: () => void;
  /** "Try again", where reading the letter failed. */
  readonly onRetry: () => void;
  /** A wish the person came to has opened: the page brings its answers out from under the tab bar. */
  readonly onOpened: (row: View) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { face, t, onOpen } = props;
  const { wishes } = face;
  const standing = wishOpen(wishes, props.open);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* The page moves only for what was touched, never by itself as the letter opens. */
  const touched = useRef(false);

  const forget = (): void => {
    touched.current = true;

    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(
    () => () => {
      if (timer.current !== null) {
        clearTimeout(timer.current);
      }
    },
    [],
  );

  const answer = (wish: LetterWish, said: NonNullable<LetterWish['answer']>): void => {
    const next = afterWish(wishes, wish.id);

    forget();
    props.onAnswer(wish.id, said);

    if (said === 'skipped') {
      onOpen(next);

      return;
    }

    // Written at once; only the move to the next one waits.
    onOpen({ id: wish.id });
    timer.current = setTimeout(() => {
      timer.current = null;
      onOpen(next);
    }, TAKEN_MS);
  };

  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: theme.palette.line,
        paddingTop: wishes.length === 0 ? 4 : 14,
        // The last row brings its own room under it.
        marginBottom: -6,
      }}
    >
      {wishes.length === 0 ? null : (
        <FadeIn>
          <View accessibilityRole="header" style={{ paddingTop: 2, paddingBottom: 6 }}>
            <AppText variant="display" style={{ fontSize: 18, lineHeight: 23, letterSpacing: -0.3 }}>
              {t('letter.wishesTitle')}
            </AppText>
          </View>
          {wishes.map((wish, at) => {
            const here = wish.id === standing?.id;

            return here ? (
              <OpenRow
                key={wish.id}
                wish={wish}
                t={t}
                onClose={() => {
                  forget();
                  onOpen('closed');
                }}
                onAnswer={(said) => {
                  answer(wish, said);
                }}
                onShown={(row) => {
                  if (touched.current) {
                    touched.current = false;
                    props.onOpened(row);
                  }
                }}
              />
            ) : (
              <ClosedRow
                key={wish.id}
                wish={wish}
                // The open one has a ground of its own, so nothing is ruled off beside it.
                ruled={at > 0 && wishes[at - 1]?.id !== standing?.id}
                t={t}
                onOpen={() => {
                  forget();
                  onOpen({ id: wish.id });
                }}
              />
            );
          })}
        </FadeIn>
      )}
      {face.waiting === 'reading' ? <Reading line={t('letter.wishesReading')} /> : null}
      {/* Without internet nothing is said (owner's word, 2026-12-23): the wishes come by themselves once it is back. */}
      {face.waiting === 'failed' ? (
        <>
          <Line text={t('letter.wishesFailed')} />
          <QuietLink label={t('letter.wishesRetry')} onPress={props.onRetry} />
        </>
      ) : null}
      {face.adding === null ? null : (
        <QuietLink
          plus
          label={t(face.adding === 'first' ? 'letter.wishAddFirst' : 'letter.wishAddMore')}
          onPress={() => {
            forget();
            // One closed before stays closed no longer: what is added opens for its answer.
            onOpen('first');
            props.onAdd();
          }}
        />
      )}
    </View>
  );
}

function ClosedRow(props: {
  readonly wish: LetterWish;
  readonly ruled: boolean;
  readonly t: Translate;
  readonly onOpen: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const large = useLargeText();
  const { wish, t } = props;
  const word = wish.answer === null || wish.answer === 'skipped' ? null : t(answerWord(wish.answer));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: false }}
      accessibilityLabel={word === null ? wish.text : `${wish.text}, ${word}`}
      accessibilityHint={word === null ? undefined : t('letter.wishChange')}
      onPress={props.onOpen}
      style={({ pressed }) => ({
        // The answer goes under its wish where large text leaves no room beside it.
        flexDirection: large && word !== null ? 'column' : 'row',
        alignItems: large && word !== null ? 'flex-start' : 'center',
        justifyContent: 'center',
        gap: large && word !== null ? 2 : 12,
        minHeight: 50,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: props.ruled ? theme.palette.line : 'transparent',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <AppText variant="body" style={{ flex: large && word !== null ? undefined : 1, fontSize: 16, lineHeight: 24 }}>
        {wish.text}
      </AppText>
      {word === null ? (
        <Icon name="chevron-down" size={18} color="inkFaint" />
      ) : (
        <AppText variant="secondary" color="ink" style={{ fontFamily: fonts.label, fontSize: 15, lineHeight: 22 }}>
          {word}
        </AppText>
      )}
    </Pressable>
  );
}

function OpenRow(props: {
  readonly wish: LetterWish;
  readonly t: Translate;
  readonly onClose: () => void;
  readonly onAnswer: (answer: NonNullable<LetterWish['answer']>) => void;
  readonly onShown: (row: View) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { wish, t } = props;
  const row = useRef<View>(null);

  return (
    <View
      ref={row}
      onLayout={() => {
        if (row.current !== null) {
          props.onShown(row.current);
        }
      }}
      style={{
        borderRadius: theme.radii.tile,
        backgroundColor: theme.palette.lineSoft,
        marginVertical: 4,
        marginHorizontal: -4,
        paddingTop: 4,
        paddingHorizontal: 14,
        paddingBottom: 14,
        gap: 6,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: true }}
        accessibilityLabel={wish.text}
        onPress={props.onClose}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 44,
          paddingVertical: 8,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <AppText variant="body" style={{ flex: 1, fontFamily: fonts.strong, fontSize: 16, lineHeight: 24 }}>
          {wish.text}
        </AppText>
        <Icon name="chevron-up" size={18} color="inkFaint" />
      </Pressable>
      <FadeIn>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={wish.text}
          style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}
        >
          {WISH_ANSWERS.map((answer) => (
            <AnswerPill
              key={answer}
              label={t(answerWord(answer))}
              on={wish.answer === answer}
              onPress={() => {
                props.onAnswer(answer);
              }}
            />
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('letter.wishRemove')}, ${wish.text}`}
            onPress={() => {
              props.onAnswer('skipped');
            }}
            style={({ pressed }) => ({
              minHeight: 44,
              justifyContent: 'center',
              marginLeft: 'auto',
              paddingHorizontal: 4,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <AppText variant="secondary" color="inkSoft">
              {t('letter.wishRemove')}
            </AppText>
          </Pressable>
        </View>
      </FadeIn>
    </View>
  );
}

function AnswerPill(props: {
  readonly label: string;
  readonly on: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { on } = props;

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: on ? theme.palette.solid : theme.palette.lineStrong,
        borderRadius: theme.radii.pill,
        backgroundColor: on ? theme.palette.solid : theme.palette.paper,
        paddingVertical: 8,
        paddingHorizontal: 14,
        opacity: pressed && !on ? 0.6 : 1,
      })}
    >
      <AppText variant="label" color={on ? 'onSolid' : 'ink'}>
        {props.label}
      </AppText>
    </Pressable>
  );
}

function Line(props: { readonly text: string }): React.JSX.Element {
  return (
    <AppText variant="secondary" color="inkSoft" style={{ paddingVertical: 10, fontSize: 15, lineHeight: 22 }}>
      {props.text}
    </AppText>
  );
}

function QuietLink(props: {
  readonly label: string;
  readonly plus?: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {props.plus === true ? <Icon name="plus" size={18} color="inkSoft" /> : null}
      <AppText
        variant="secondary"
        color={props.plus === true ? 'inkSoft' : 'ink'}
        style={{ flexShrink: 1, fontSize: 15, lineHeight: 22 }}
      >
        {props.label}
      </AppText>
    </Pressable>
  );
}

/** Three dots breathing one after the other while the letter is read; still under Reduce Motion. */
function Reading(props: { readonly line: string }): React.JSX.Element {
  const theme = useTheme();
  const [beat] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (theme.reduceMotion) {
      return;
    }

    const loop = Animated.loop(
      Animated.timing(beat, { toValue: 3, duration: 1200, easing: Easing.linear, useNativeDriver: true }),
    );

    loop.start();

    return () => {
      loop.stop();
    };
  }, [beat, theme.reduceMotion]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={props.line}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}
    >
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[0, 1, 2].map((at) => (
          <Animated.View
            key={at}
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: theme.palette.inkSoft,
              opacity: theme.reduceMotion
                ? 0.5
                : beat.interpolate({
                    inputRange: [0, 1, 2, 3],
                    outputRange: [0, 1, 2, 0].map((lit) => (lit === at ? 1 : 0.2)),
                  }),
            }}
          />
        ))}
      </View>
      <AppText variant="secondary" color="inkSoft" style={{ flexShrink: 1, fontSize: 15, lineHeight: 22 }}>
        {props.line}
      </AppText>
    </View>
  );
}
