import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import {
  MOOD_COLOURS,
  tidyMoodName,
  withMoodColour,
  withMoodName,
  wornPalette,
  type MoodColour,
  type MoodColours,
} from '@/domain/entities/MoodColours';
import { createTranslator, type Locale, type Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { toneFor } from '../components/emotionTone';
import { FadeIn } from '../components/FadeIn';
import { Icon } from '../components/Icon';
import { MoodNameField } from '../components/MoodNameField';
import { isOneWord, moodKey } from '../components/moodWords';
import { Segment } from '../components/Segment';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useLargeText } from '../hooks/useLargeText';
import { moodDot } from '../theme/moodShades';
import { useTheme } from '../theme/ThemeProvider';

/** Highest first, as the moods are listed everywhere else. */
const MOODS = [5, 4, 3, 2, 1] as const;

/** The days of the sample week: every mood at least once, none of them the person's own. */
const SAMPLE_WEEK = [3, 2, 4, 5, 1, 4, 5] as const;
const SAMPLE_HEIGHT = 92;
const SAMPLE_LOWEST = 22;
const SAMPLE_STEP = 16;

const SWATCH = 34;
/** The chosen one's ring: a gap of the card's own ground, then the line. */
const RING_GAP = 3;
const RING_LINE = 2;
const RINGED = SWATCH + 2 * (RING_GAP + RING_LINE);

/**
 * What the five moods are called and the colours they wear (owner's picks,
 * 2026-12-28, canvas "Own mood colours", variant A with the name in the row):
 * the app's own or the person's, one tap apart. The app's are there to look at
 * and only the person's own open (owner's word, 2026-12-29): a colour picked
 * among the app's used to turn the switch over by itself, and nobody could tell
 * what the switch was for. A colour is picked from a list where every one has
 * been checked in both themes rather than from a wheel, where most would not
 * read.
 *
 * The change is on screen at once, here and on every chart, old entries
 * included. An entry itself holds a mood and never its colour or its name, so
 * nothing in the journal changes.
 */
export function MoodColoursScreen(props: {
  readonly colours: MoodColours;
  readonly locale: Locale;
  readonly t: Translate;
  readonly onChange: (colours: MoodColours) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const theme = useTheme();
  const large = useLargeText();
  const top = useDrawnTop(70);
  const sides = useDrawnSides();
  const { colours, t } = props;
  const worn = wornPalette(colours);
  /** The one mood whose colours are laid out. */
  const [open, setOpen] = useState<number | null>(null);
  const page = useRef<View>(null);
  const scroll = useRef<ScrollView>(null);
  const scrolled = useRef(0);
  const openRow = useRef<View>(null);

  /** What the app calls the moods, whatever the person does. */
  const usual = createTranslator(props.locale);
  /** A name being written: put on once it is finished, so the charts do not follow every letter. */
  const [typed, setTyped] = useState<{ readonly mood: number; readonly name: string } | null>(null);

  /** The moods with the name being written put on, whatever else is about to happen to them. */
  const settled = (): MoodColours => {
    if (typed === null) {
      return colours;
    }

    const name = tidyMoodName(typed.name);

    return withMoodName(colours, typed.mood, name === usual(moodKey(typed.mood)) ? '' : name);
  };

  const change = (next: MoodColours): void => {
    setTyped(null);

    if (next !== colours) {
      props.onChange(next);
    }
  };

  /* Leaving with the keyboard up, by the arrow, a swipe or a tab, keeps the name too. */
  const leave = useRef<() => void>(() => undefined);

  useEffect(() => {
    leave.current = () => {
      if (typed !== null) {
        change(settled());
      }
    };
  });

  useEffect(
    () => () => {
      leave.current();
    },
    [],
  );

  const wear = (which: MoodColours['worn']): void => {
    change({ ...settled(), worn: which });
  };

  const { reduceMotion } = theme;
  /** Moves the page just enough for the open mood to stand whole over what covers its foot. */
  const bringUp = useCallback(
    (covered: number): void => {
      openRow.current?.measureInWindow((_x, y, _width, height) => {
        const hidden = y + height - covered;

        if (hidden > 0) {
          scroll.current?.scrollTo({ y: scrolled.current + hidden, animated: !reduceMotion });
        }
      });
    },
    [reduceMotion],
  );

  /* The keyboard would leave the name in sight and half of its colours under it. */
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', (event) => {
      bringUp(event.endCoordinates.screenY);
    });

    return () => {
      shown.remove();
    };
  }, [bringUp]);

  return (
    <View ref={page} style={{ flex: 1, backgroundColor: theme.palette.canvas }}>
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: top, ...sides, paddingBottom: TAB_BAR_ROOM }}
        onScroll={(event) => {
          scrolled.current = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={100}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={{ flexDirection: 'row' }}>
          <BackButton t={t} onPress={props.onBack} />
        </View>
        <AppText variant="display" style={{ marginTop: 14, marginBottom: 20 }}>
          {t('moodColours.title')}
        </AppText>

        <SampleWeek />

        <View
          style={{
            flexDirection: large ? 'column' : 'row',
            gap: 4,
            padding: 4,
            marginVertical: 16,
            borderRadius: large ? 26 : 999,
            backgroundColor: theme.palette.lineSoft,
          }}
        >
          <Segment
            label={t('moodColours.default')}
            chosen={colours.worn === 'default'}
            onPress={() => {
              setOpen(null);
              wear('default');
            }}
          />
          <Segment
            label={t('moodColours.own')}
            chosen={colours.worn === 'own'}
            onPress={() => {
              wear('own');
            }}
          />
        </View>

        <View
          style={{
            borderWidth: 1,
            borderColor: theme.palette.line,
            borderRadius: 22,
            backgroundColor: theme.palette.paper,
            paddingHorizontal: 20,
          }}
        >
          {MOODS.map((mood) => {
            const colour = worn[mood - 1];

            return colour === undefined ? null : (
              <MoodRow
                key={mood}
                mood={mood}
                colour={colour}
                fixed={colours.worn === 'default'}
                open={open === mood}
                ruled={mood !== MOODS[0]}
                name={typed?.mood === mood ? typed.name : t(moodKey(mood))}
                usual={usual(moodKey(mood))}
                t={t}
                onToggle={() => {
                  change(settled());
                  setOpen(open === mood ? null : mood);
                }}
                onName={(name) => {
                  setTyped({ mood, name });
                }}
                onNamed={() => {
                  change(settled());
                }}
                onPick={(picked) => {
                  change(withMoodColour(settled(), mood, picked));
                }}
                onShown={(row) => {
                  openRow.current = row;
                  // The last moods open under the tab bar on a small phone.
                  page.current?.measureInWindow((_x, y, _width, height) => {
                    bringUp(y + height - TAB_BAR_ROOM);
                  });
                }}
              />
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

/** What the colours look like where they are seen most. The rows below say the same in words, so it is not read aloud. */
function SampleWeek(): React.JSX.Element {
  const theme = useTheme();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        height: SAMPLE_HEIGHT + 2 * 18,
        borderWidth: 1,
        borderColor: theme.palette.line,
        borderRadius: 22,
        backgroundColor: theme.palette.paper,
        paddingVertical: 18,
        paddingHorizontal: 20,
      }}
    >
      {SAMPLE_WEEK.map((mood, day) => (
        <View
          key={day}
          style={{
            width: 30,
            height: SAMPLE_LOWEST + (mood - 1) * SAMPLE_STEP,
            borderRadius: 7,
            backgroundColor: theme.palette[toneFor(mood)],
          }}
        />
      ))}
    </View>
  );
}

/** A mood's name and the colour it wears; open, the name to write over and every colour it can be given. */
function MoodRow(props: {
  readonly mood: number;
  readonly colour: MoodColour;
  /** As it is called now, or as it is being written. */
  readonly name: string;
  readonly usual: string;
  /** The app's own mood: a line to read, with nothing in it to open. */
  readonly fixed: boolean;
  readonly open: boolean;
  /** A line over it: every row but the first. */
  readonly ruled: boolean;
  readonly t: Translate;
  readonly onToggle: () => void;
  readonly onName: (typed: string) => void;
  readonly onNamed: () => void;
  readonly onPick: (colour: MoodColour) => void;
  /** Its colours have been laid out. */
  readonly onShown: (row: View) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { fixed, name, t } = props;
  const open = props.open && !fixed;
  const { fontScale } = useWindowDimensions();
  const row = useRef<View>(null);
  const dot = (
    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.palette[toneFor(props.mood)] }} />
  );
  const label = `${name}, ${t(`moodColour.${props.colour}`)}`;
  const line = { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 12 } as const;
  const word = (
    <AppText
      // A row with nothing else to change is not measured again when the text size does, and its word is lost.
      key={fontScale}
      variant="body"
      numberOfLines={isOneWord(name) ? 1 : 2}
      shrinkTo={0.6}
      style={{ flex: 1, fontSize: 16, lineHeight: 24 }}
    >
      {name}
    </AppText>
  );

  return (
    <View ref={row} style={{ borderTopWidth: props.ruled ? 1 : 0, borderTopColor: theme.palette.line }}>
      {open ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 6 }}>
          {dot}
          <MoodNameField value={name} usual={props.usual} t={t} onChange={props.onName} onDone={props.onNamed} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={name === '' ? props.usual : name}
            accessibilityState={{ expanded: true }}
            onPress={props.onToggle}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              // The arrow stays where it was on the closed row; the room for a finger goes into the card's edge.
              marginRight: -13,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name="chevron-up" size={18} color="inkFaint" />
          </Pressable>
        </View>
      ) : fixed ? (
        <View accessible accessibilityLabel={label} style={line}>
          {dot}
          {word}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded: false }}
          onPress={props.onToggle}
          style={({ pressed }) => ({ ...line, opacity: pressed ? 0.6 : 1 })}
        >
          {dot}
          {word}
          <Icon name="chevron-down" size={18} color="inkFaint" />
        </Pressable>
      )}
      {open ? (
        <View
          onLayout={() => {
            if (row.current !== null) {
              props.onShown(row.current);
            }
          }}
        >
          <FadeIn>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={name}
              style={{ flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 12 }}
            >
              {MOOD_COLOURS.map((colour) => (
                <Swatch
                  key={colour}
                  colour={colour}
                  chosen={colour === props.colour}
                  label={t(`moodColour.${colour}`)}
                  onPress={() => {
                    props.onPick(colour);
                  }}
                />
              ))}
            </View>
          </FadeIn>
        </View>
      ) : null}
    </View>
  );
}

/** One colour. The ring and not the colour says which is worn; its name is for a screen reader. */
function Swatch(props: {
  readonly colour: MoodColour;
  readonly chosen: boolean;
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={props.label}
      accessibilityState={{ checked: props.chosen }}
      onPress={props.onPress}
      style={({ pressed }) => ({
        // Six across, and fewer on a window too narrow for six a finger can tell apart.
        width: '16.66%',
        minWidth: 44,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <View
        style={{
          width: RINGED,
          height: RINGED,
          borderRadius: RINGED / 2,
          borderWidth: RING_LINE,
          borderColor: props.chosen ? theme.palette.ink : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: SWATCH,
            height: SWATCH,
            borderRadius: SWATCH / 2,
            backgroundColor: moodDot(props.colour, theme.isDark ? 'dark' : 'light'),
          }}
        />
      </View>
    </Pressable>
  );
}
