import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { MOOD_COLOURS, withMoodColour, wornPalette, type MoodColour, type MoodColours } from '@/domain/entities/MoodColours';
import type { Translate } from '@/i18n';

import { AppText } from '../components/AppText';
import { BackButton } from '../components/BackButton';
import { toneFor } from '../components/emotionTone';
import { FadeIn } from '../components/FadeIn';
import { Icon } from '../components/Icon';
import { moodKey } from '../components/MoodLine';
import { Segment } from '../components/Segment';
import { TAB_BAR_ROOM } from '../components/TabBar';
import { useDrawnSides } from '../hooks/useDrawnSides';
import { useDrawnTop } from '../hooks/useDrawnTop';
import { useLargeText } from '../hooks/useLargeText';
import { moodDot } from '../theme/moodShades';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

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
 * The colours the five moods wear (owner's pick of three drawings, 2026-12-28,
 * canvas "Own mood colours", variant A): the app's own or the person's, one
 * tap apart. A colour is picked from a list where every one has been checked
 * in both themes rather than from a wheel, where most would not read.
 *
 * The change is on screen at once, here and on every chart, old entries
 * included. An entry itself holds a mood and never a colour, so nothing in the
 * journal changes.
 */
export function MoodColoursScreen(props: {
  readonly colours: MoodColours;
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

  const wear = (which: MoodColours['worn']): void => {
    props.onChange({ ...colours, worn: which });
  };

  /* The last moods open under the tab bar on a small phone; the page moves just enough to show them whole. */
  const bringUp = (row: View): void => {
    page.current?.measureInWindow((_x, pageY, _width, pageHeight) => {
      row.measureInWindow((_rowX, rowY, _rowWidth, rowHeight) => {
        const hidden = rowY + rowHeight - (pageY + pageHeight - TAB_BAR_ROOM);

        if (hidden > 0) {
          scroll.current?.scrollTo({ y: scrolled.current + hidden, animated: !theme.reduceMotion });
        }
      });
    });
  };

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
                open={open === mood}
                ruled={mood !== MOODS[0]}
                t={t}
                onToggle={() => {
                  setOpen(open === mood ? null : mood);
                }}
                onPick={(picked) => {
                  props.onChange(withMoodColour(colours, mood, picked));
                }}
                onShown={bringUp}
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

/** A mood and the colour it wears; open, every colour it can be given. */
function MoodRow(props: {
  readonly mood: number;
  readonly colour: MoodColour;
  readonly open: boolean;
  /** A line over it: every row but the first. */
  readonly ruled: boolean;
  readonly t: Translate;
  readonly onToggle: () => void;
  readonly onPick: (colour: MoodColour) => void;
  /** Its colours have been laid out. */
  readonly onShown: (row: View) => void;
}): React.JSX.Element {
  const theme = useTheme();
  const { open, t } = props;
  const row = useRef<View>(null);
  const name = t(moodKey(props.mood));

  return (
    <View ref={row} style={{ borderTopWidth: props.ruled ? 1 : 0, borderTopColor: theme.palette.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${t(`moodColour.${props.colour}`)}`}
        accessibilityState={{ expanded: open }}
        onPress={props.onToggle}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
          minHeight: 56,
          paddingVertical: 12,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <View
          style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: theme.palette[toneFor(props.mood)] }}
        />
        <AppText
          variant="body"
          style={[{ flex: 1, fontSize: 16, lineHeight: 24 }, open ? { fontFamily: fonts.strong } : null]}
        >
          {name}
        </AppText>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} color="inkFaint" />
      </Pressable>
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
