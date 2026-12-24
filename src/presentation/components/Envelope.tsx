import { useId } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import { charmTint, Face, type CharmFace } from './AffirmationCharm';
import { mix } from './colourMix';
import { Volume } from './Volume';
import { useTheme } from '../theme/ThemeProvider';

/** The envelope's own box, the size it had on the canvas boards LetterCloseAnim and LetterOpenAnim (2026-12-15). */
export const ENVELOPE_WIDTH = 220;
export const ENVELOPE_HEIGHT = 150;

/** The letter inside it: its place in the envelope and its size. */
export const SHEET = { left: 18, top: 8, width: 184, height: 136 } as const;

/** The flap with its soft edge under it. */
const FLAP_HEIGHT = 102;
const PERSPECTIVE = 700;

/** The face's 40-point box, below the closed flap's point. */
const FACE_SIZE = 62;
const FACE_MIDDLE = 114;

export const MOVE_EASING = Easing.bezier(0.4, 0, 0.2, 1);

/** The sheet's own few bars: a shape of a voice, not this letter's. */
const SHEET_BARS = [6, 10, 16, 22, 14, 8, 18, 24, 15, 9, 13, 20, 12, 7, 11, 17, 10, 6];

/** One stretch of a timeline in milliseconds, eased, from one value to another; held either side. */
export function during(
  time: Animated.Value,
  from: number,
  to: number,
  values: readonly [number, number],
  easing: (value: number) => number = MOVE_EASING,
): Animated.AnimatedInterpolation<number> {
  return time.interpolate({
    inputRange: [from, to],
    outputRange: [values[0], values[1]],
    easing,
    extrapolate: 'clamp',
  });
}

/** Shown from one moment on, as a switch rather than a fade: which of two copies is in front. */
export function switchAt(time: Animated.Value, at: number, shown: boolean): Animated.AnimatedInterpolation<number> {
  return time.interpolate({
    inputRange: [at - 1, at],
    outputRange: shown ? [0, 1] : [1, 0],
    extrapolate: 'clamp',
  });
}

/** The affirmations' lavender: the colour that lights a letter's goals, and what came true of them. */
const LETTER_TINT = 2;

/** A letter sleeps until its day, and is awake once it has been opened. */
const ASLEEP: CharmFace = 'joy';
const AWAKE: CharmFace = 'smile';

interface EnvelopeColours {
  readonly fill: string;
  /** The face, the voice on the sheet, and the shade the light leaves. */
  readonly deep: string;
  /** Where the light falls. */
  readonly lit: string;
  /** Away from the light. */
  readonly shade: string;
  readonly flapTop: string;
  readonly flapPoint: string;
  /** The flap's other side, seen while it stands open. */
  readonly flapInside: string;
  /** The inside of the envelope, behind the letter. */
  readonly inside: string;
  readonly gloss: number;
  readonly flapShade: number;
  readonly sheet: string;
  readonly sheetLine: string;
  readonly sheetShadow: string;
}

/*
 * The affirmation charms' own light (owner's word, 2026-12-24: the letter in
 * the affirmations' style, one style for the app). It is turned down on the
 * dark ground, where a shape this large would glow.
 */
function useEnvelopeColours(): EnvelopeColours {
  const { palette, isDark } = useTheme();
  const { fill, deep } = charmTint(LETTER_TINT, isDark);
  const light = isDark ? 0.2 : 0.55;

  return {
    fill,
    deep,
    lit: mix(fill, '#FFFFFF', light),
    shade: mix(fill, deep, isDark ? 0.2 : 0.38),
    flapTop: mix(fill, '#FFFFFF', light * 0.9),
    flapPoint: mix(fill, '#FFFFFF', light * 0.35),
    flapInside: mix(fill, deep, isDark ? 0.08 : 0.2),
    inside: mix(fill, deep, isDark ? 0.14 : 0.3),
    gloss: isDark ? 0.1 : 0.5,
    flapShade: isDark ? 0.1 : 0.16,
    sheet: palette.paper,
    sheetLine: mix(fill, deep, isDark ? 0.12 : 0.1),
    // The deep colour is the light one at night, and nothing glows then (§7.6).
    sheetShadow: isDark ? '#000000' : deep,
  };
}

/**
 * One layer of the envelope, moved by the timeline. Every layer is placed
 * over the same box; which one is in front is the order they are drawn in.
 */
export interface EnvelopeLayers {
  /** The flap folded up behind the letter: open. */
  readonly flapBehind: FlapLayer;
  /** The same flap over the pocket: closed, or closing. */
  readonly flapFront: FlapLayer;
  readonly sheet: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
  /** 1 while its eyes are shut, 0 while they are open. */
  readonly asleep: Animated.AnimatedInterpolation<number>;
  /** The envelope itself, without the letter: it leaves when the letter has come out. */
  readonly shell?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
}

/**
 * The envelope, drawn and moved by its layers: a charm like the
 * affirmations', with one of their faces, and no seal. What closes it is the
 * flap and its eyes. Decorative throughout: the screen around it says in
 * words what is happening.
 */
export function Envelope(props: {
  readonly layers: EnvelopeLayers;
  /** A spoken letter shows a few bars over its lines; a typed one, lines only. */
  readonly voice: boolean;
}): React.JSX.Element {
  const colours = useEnvelopeColours();
  const { layers } = props;

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: ENVELOPE_WIDTH, height: ENVELOPE_HEIGHT }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, layers.shell]}>
        <View style={[StyleSheet.absoluteFill, { borderRadius: 30, backgroundColor: colours.inside }]} />
        {/* Square shoulders while the flap stands open, so it rises out of the envelope and not off its round corners. */}
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 32,
            backgroundColor: colours.inside,
            opacity: layers.flapBehind.opacity,
          }}
        />
        <Flap colours={colours} layer={layers.flapBehind} side="inside" />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: SHEET.left, top: SHEET.top }, layers.sheet]}>
        <Sheet voice={props.voice} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, layers.shell]}>
        <Pocket colours={colours} />
        <EnvelopeFace
          face={AWAKE}
          color={colours.deep}
          opacity={layers.asleep.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })}
        />
        <EnvelopeFace face={ASLEEP} color={colours.deep} opacity={layers.asleep} />
        <Flap colours={colours} layer={layers.flapFront} side="outside" />
      </Animated.View>
    </View>
  );
}

/**
 * The soft shadow under the envelope, in its own deep colour as the charms'
 * is. A part of its own, placed by the screen, for it stays on the ground
 * when the envelope leaves it.
 */
export function EnvelopeShadow(props: {
  readonly style?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
}): React.JSX.Element {
  const { deep } = useEnvelopeColours();
  const id = useSvgId();
  const width = ENVELOPE_WIDTH * 0.82;

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', left: (ENVELOPE_WIDTH - width) / 2, top: ENVELOPE_HEIGHT - 6 },
        props.style,
      ]}
    >
      <Svg width={width} height={34} viewBox="0 0 100 34" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id={`ground${id}`} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={deep} stopOpacity={0.34} />
            <Stop offset="0.6" stopColor={deep} stopOpacity={0.12} />
            <Stop offset="1" stopColor={deep} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={50} cy={17} rx={50} ry={17} fill={`url(#ground${id})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * A letter as a small round mark, the envelope's colour and face, kin to the
 * picked affirmation in the journal's header: asleep while it still waits,
 * awake once it has been opened.
 */
export function LetterMark(props: { readonly size: number; readonly asleep: boolean }): React.JSX.Element {
  const theme = useTheme();
  const { fill, deep } = charmTint(LETTER_TINT, theme.isDark);

  return (
    <View
      style={{
        width: props.size,
        height: props.size,
        borderRadius: props.size / 2,
        backgroundColor: fill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Volume radius="round" strength={theme.isDark ? 0.35 : 0.9} />
      <Face face={props.asleep ? ASLEEP : AWAKE} color={deep} size={props.size * 0.74} />
    </View>
  );
}

/**
 * The letter as it sits in the envelope, its words unseen: a few bars and
 * three lines for a spoken one, five lines for a typed one.
 */
export function Sheet(props: { readonly voice: boolean }): React.JSX.Element {
  const colours = useEnvelopeColours();
  const lines = props.voice ? [18, 18, 58] : [18, 18, 18, 18, 58];

  return (
    <View
      style={{
        width: SHEET.width,
        height: SHEET.height,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colours.fill,
        backgroundColor: colours.sheet,
        shadowColor: colours.sheetShadow,
        shadowOpacity: 0.12,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 5 },
      }}
    >
      {props.voice ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, height: 26, marginTop: 18, marginHorizontal: 18 }}>
          {SHEET_BARS.map((height, at) => (
            <View key={at} style={{ flex: 1, height, borderRadius: 3, backgroundColor: colours.deep }} />
          ))}
        </View>
      ) : null}
      {lines.map((right, at) => (
        <View
          key={at}
          style={{
            marginTop: at === 0 ? (props.voice ? 14 : 24) : 8,
            marginLeft: 18,
            marginRight: right,
            height: 6,
            borderRadius: 3,
            backgroundColor: colours.sheetLine,
          }}
        />
      ))}
    </View>
  );
}

/** SVG references are by id, and more than one envelope can be on the screen. */
function useSvgId(): string {
  return useId().replace(/[^a-zA-Z0-9]/g, '');
}

function EnvelopeFace(props: {
  readonly face: CharmFace;
  readonly color: string;
  readonly opacity: Animated.AnimatedInterpolation<number>;
}): React.JSX.Element {
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: (ENVELOPE_WIDTH - FACE_SIZE) / 2,
        top: FACE_MIDDLE - FACE_SIZE / 2,
        opacity: props.opacity,
      }}
    >
      <Face face={props.face} color={props.color} size={FACE_SIZE} />
    </Animated.View>
  );
}

/** The flap: the envelope's own top corners, down to a rounded point. */
const FLAP =
  'M30 0H190Q218 0 220 21Q220 29 212 34L133 82Q110 96 87 82L8 34Q0 29 0 21Q2 0 30 0Z';

/** The flap seen from inside, folded up: as wide as the envelope where it folds. */
const FLAP_OPEN = 'M0 0H220V5Q220 10 215 14L133 82Q110 96 87 82L5 14Q0 10 0 5Z';

/** The envelope's front: a soft dip where the letter goes in, and its own round corners below. */
const POCKET =
  'M0 30Q0 19 10 25L88 73Q110 86 132 73L210 25Q220 19 220 30V120Q220 150 190 150H30Q0 150 0 120Z';

function Flap(props: {
  readonly colours: EnvelopeColours;
  readonly layer: FlapLayer;
  readonly side: 'inside' | 'outside';
}): React.JSX.Element {
  const { colours } = props;
  const id = useSvgId();

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: ENVELOPE_WIDTH,
        height: FLAP_HEIGHT,
        opacity: props.layer.opacity,
        transformOrigin: 'top',
        transform: [{ perspective: PERSPECTIVE }, { rotateX: props.layer.rotate }],
      }}
    >
      <Svg
        width={ENVELOPE_WIDTH}
        height={FLAP_HEIGHT}
        viewBox={`0 0 ${String(ENVELOPE_WIDTH)} ${String(FLAP_HEIGHT)}`}
      >
        {props.side === 'inside' ? (
          <Path d={FLAP_OPEN} fill={colours.flapInside} />
        ) : (
          <>
            <Defs>
              <LinearGradient id={`flap${id}`} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={90}>
                <Stop offset="0" stopColor={colours.flapTop} />
                <Stop offset="1" stopColor={colours.flapPoint} />
              </LinearGradient>
              <ClipPath id={`clip${id}`}>
                <Path d={FLAP} />
              </ClipPath>
            </Defs>
            {/* The edge it casts on the pocket: the only line the closed envelope has. */}
            <G y={5}>
              <Path d={FLAP} fill={colours.deep} opacity={colours.flapShade} />
            </G>
            <Path d={FLAP} fill={`url(#flap${id})`} />
            <G clipPath={`url(#clip${id})`}>
              <Ellipse
                cx={62}
                cy={15}
                rx={34}
                ry={8}
                fill="#FFFFFF"
                opacity={colours.gloss}
                rotation={-6}
                originX={62}
                originY={15}
              />
            </G>
          </>
        )}
      </Svg>
    </Animated.View>
  );
}

/** Lit from the upper left and deepening toward the lower right, as the charms are. */
function Pocket(props: { readonly colours: EnvelopeColours }): React.JSX.Element {
  const { colours } = props;
  const id = useSvgId();

  return (
    <Svg
      width={ENVELOPE_WIDTH}
      height={ENVELOPE_HEIGHT}
      viewBox={`0 0 ${String(ENVELOPE_WIDTH)} ${String(ENVELOPE_HEIGHT)}`}
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      <Defs>
        <RadialGradient id={`body${id}`} gradientUnits="userSpaceOnUse" cx={84} cy={44} r={190} fx={76} fy={34}>
          <Stop offset="0" stopColor={colours.lit} />
          <Stop offset="0.55" stopColor={colours.fill} />
          <Stop offset="1" stopColor={colours.shade} />
        </RadialGradient>
      </Defs>
      <Path d={POCKET} fill={`url(#body${id})`} />
    </Svg>
  );
}

/** One of the flap's two copies: its angle, and whether it is the one showing. */
export interface FlapLayer {
  readonly rotate: Animated.AnimatedInterpolation<string>;
  readonly opacity: Animated.AnimatedInterpolation<number>;
}

/**
 * The flap turning between `start` and `end`: 180 degrees is folded up and
 * open, 0 is down over the pocket. The copy behind the letter shows while it
 * stands past upright, the copy over the pocket once it has come down past
 * it, so the letter is always between them.
 */
export function flapLayers(
  time: Animated.Value,
  start: number,
  end: number,
  closing: boolean,
): { readonly behind: FlapLayer; readonly front: FlapLayer } {
  const progress = during(time, start, end, [0, 1]);
  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: closing ? ['180deg', '0deg'] : ['0deg', '180deg'],
  });
  const upFirst = progress.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [1, 1, 0, 0] });
  const upLast = progress.interpolate({ inputRange: [0, 0.5, 0.5001, 1], outputRange: [0, 0, 1, 1] });

  return closing
    ? { behind: { rotate, opacity: upFirst }, front: { rotate, opacity: upLast } }
    : { behind: { rotate, opacity: upLast }, front: { rotate, opacity: upFirst } };
}
