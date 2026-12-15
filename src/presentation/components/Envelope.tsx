import { Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';
import { Path, Svg } from 'react-native-svg';

import { mix } from './colourMix';
import { WaveMark } from './WaveMark';
import { useTheme } from '../theme/ThemeProvider';

/** The envelope as drawn on the canvas boards LetterCloseAnim and LetterOpenAnim (2026-12-15). */
export const ENVELOPE_WIDTH = 220;
export const ENVELOPE_HEIGHT = 150;

/** The letter inside it: its place in the envelope and its size. */
export const SHEET = { left: 18, top: 8, width: 184, height: 136 } as const;

const FLAP_HEIGHT = 106;
const SEAL_SIZE = 38;
const SEAL_TOP = 81;
const PERSPECTIVE = 700;

/** The house curve (§7.5), for the seal landing. */
export const SPRING_EASING = Easing.bezier(0.2, 0.9, 0.3, 1.2);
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

export interface EnvelopeColours {
  readonly back: string;
  readonly pocket: string;
  readonly flap: string;
  readonly sheet: string;
  readonly line: string;
  readonly ink: string;
  readonly seal: string;
  readonly onSeal: string;
}

/** The envelope's paper in either theme: the page's own colours, a little apart from each other. */
export function useEnvelopeColours(): EnvelopeColours {
  const { palette } = useTheme();

  return {
    back: mix(palette.canvas, palette.line, 0.4),
    pocket: mix(palette.paper, palette.canvas, 0.6),
    flap: mix(palette.paper, palette.line, 0.25),
    sheet: palette.paper,
    line: palette.line,
    ink: palette.ink,
    seal: palette.solid,
    onSeal: palette.onSolid,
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
  readonly seal: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
  /** The envelope itself, without the letter: it leaves when the letter has come out. */
  readonly shell?: Animated.WithAnimatedValue<StyleProp<ViewStyle>>;
}

/**
 * The envelope, drawn and moved by its layers. Decorative throughout: the
 * screen around it says in words what is happening.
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
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, layers.shell]}>
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: colours.line,
            backgroundColor: colours.back,
          }}
        />
        <Flap colours={colours} rotate={layers.flapBehind.rotate} opacity={layers.flapBehind.opacity} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: SHEET.left, top: SHEET.top }, layers.sheet]}>
        <Sheet colours={colours} voice={props.voice} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }, layers.shell]}>
        <Pocket colours={colours} />
        <Flap colours={colours} rotate={layers.flapFront.rotate} opacity={layers.flapFront.opacity} />
      </Animated.View>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: ENVELOPE_WIDTH / 2 - SEAL_SIZE / 2,
            top: SEAL_TOP,
            width: SEAL_SIZE,
            height: SEAL_SIZE,
            borderRadius: SEAL_SIZE / 2,
            backgroundColor: colours.seal,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#16181D',
            shadowOpacity: 0.22,
            shadowRadius: 5,
            shadowOffset: { width: 0, height: 4 },
          },
          layers.seal,
        ]}
      >
        <WaveMark width={22} color={colours.onSeal} />
      </Animated.View>
    </View>
  );
}

/**
 * The letter as it sits in the envelope, its words unseen: a few bars and
 * three lines for a spoken one, five lines for a typed one.
 */
export function Sheet(props: { readonly colours: EnvelopeColours; readonly voice: boolean }): React.JSX.Element {
  const { colours } = props;
  const lines = props.voice ? [16, 16, 56] : [16, 16, 16, 16, 56];

  return (
    <View
      style={{
        width: SHEET.width,
        height: SHEET.height,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colours.line,
        backgroundColor: colours.sheet,
        shadowColor: '#16181D',
        shadowOpacity: 0.08,
        shadowRadius: 7,
        shadowOffset: { width: 0, height: 6 },
      }}
    >
      {props.voice ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, height: 26, marginTop: 18, marginHorizontal: 16 }}>
          {SHEET_BARS.map((height, at) => (
            <View key={at} style={{ flex: 1, height, borderRadius: 2, backgroundColor: colours.ink, opacity: 0.7 }} />
          ))}
        </View>
      ) : null}
      {lines.map((right, at) => (
        <View
          key={at}
          style={{
            marginTop: at === 0 ? (props.voice ? 14 : 22) : 8,
            marginLeft: 16,
            marginRight: right,
            height: 6,
            borderRadius: 3,
            backgroundColor: colours.line,
          }}
        />
      ))}
    </View>
  );
}

function Flap(props: {
  readonly colours: EnvelopeColours;
  readonly rotate: Animated.AnimatedInterpolation<string>;
  readonly opacity: Animated.AnimatedInterpolation<number>;
}): React.JSX.Element {
  const w = ENVELOPE_WIDTH;
  const half = w / 2;

  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: w,
        height: FLAP_HEIGHT,
        opacity: props.opacity,
        transformOrigin: 'top',
        transform: [{ perspective: PERSPECTIVE }, { rotateX: props.rotate }],
      }}
    >
      <Svg width={w} height={FLAP_HEIGHT} viewBox={`0 0 ${String(w)} ${String(FLAP_HEIGHT)}`}>
        <Path
          d={`M6 1.5 H${String(w - 6)} Q${String(w - 1.5)} 1.5 ${String(w - 3)} 6 L${String(half + 6)} 98 Q${String(half)} 104 ${String(half - 6)} 98 L3 6 Q1.5 1.5 6 1.5 Z`}
          fill={props.colours.flap}
          stroke={props.colours.line}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      </Svg>
    </Animated.View>
  );
}

function Pocket(props: { readonly colours: EnvelopeColours }): React.JSX.Element {
  const w = ENVELOPE_WIDTH;
  const h = ENVELOPE_HEIGHT;
  const half = w / 2;

  return (
    <Svg width={w} height={h} viewBox={`0 0 ${String(w)} ${String(h)}`} style={{ position: 'absolute', top: 0, left: 0 }}>
      <Path
        d={`M1.5 4 L${String(half)} 94 L${String(w - 1.5)} 4 V${String(h - 12)} Q${String(w - 1.5)} ${String(h - 1.5)} ${String(w - 12)} ${String(h - 1.5)} H12 Q1.5 ${String(h - 1.5)} 1.5 ${String(h - 12)} Z`}
        fill={props.colours.pocket}
        stroke={props.colours.line}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      <Path
        d={`M10 ${String(h - 3)} L${String(half - 16)} 100 M${String(w - 10)} ${String(h - 3)} L${String(half + 16)} 100`}
        fill="none"
        stroke={props.colours.line}
        strokeWidth={1.2}
        strokeLinecap="round"
      />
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
