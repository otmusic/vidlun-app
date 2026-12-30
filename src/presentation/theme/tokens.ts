export interface Palette {
  readonly canvas: string;
  readonly paper: string;
  readonly ink: string;
  readonly inkSoft: string;
  readonly inkFaint: string;
  readonly line: string;
  readonly lineSoft: string;
  readonly lineStrong: string;
  readonly accent: string;
  readonly accentSoft: string;
  readonly accentInk: string;
  readonly onAccent: string;
  /**
   * The primary button is ink, not accent. In the new identity the loudest
   * control on a screen is the one with the most contrast rather than the most
   * colour, which leaves the accent free to mean one thing again.
   */
  readonly solid: string;
  readonly onSolid: string;
  /** A dark block inside a light screen, and the reverse at night. */
  readonly panel: string;
  readonly onPanel: string;
  /** Acid lime. It backs the record button and marks nothing else. */
  readonly lime: string;
  /** The same lime at fill strength, for a pill that must not shout. */
  readonly limeSoft: string;
  /**
   * The days between a period's two ends on the calendar: a sand rather than
   * lime (owner's word, 2026-11-11), because the days carry their moods as
   * dots now, and a green band read as one more good mood. Lime is the
   * record button's (§7.1).
   */
  readonly range: string;
  /** A filled square that is not a card: home-screen tiles, icon previews. */
  readonly tile: string;
  readonly tileInk: string;
  /** The two ends of a loading placeholder, pulsing between them. */
  readonly skeleton: string;
  readonly skeletonLift: string;
  /**
   * The record button is its own surface, not the primary button's. On dark it
   * lifts off the page instead of inverting to paper: a white disc the size of
   * a fist is the last thing anyone wants at night.
   */
  readonly record: string;
  readonly onRecord: string;
  readonly recordEdge: string;
  /** The floating tab bar, which sits over content and must let it through. */
  readonly bar: string;
  /**
   * The surface Vidlun's own answer sits on. Violet rather than the accent, so
   * that "this part is Vidlun's" is a place on the card rather than one more
   * thing the teal has to mean.
   */
  readonly voiceSoft: string;
  readonly warm: string;
  readonly warmSoft: string;
  readonly warmInk: string;
  readonly calm: string;
  readonly calmSoft: string;
  readonly calmInk: string;
  readonly tension: string;
  readonly tensionSoft: string;
  readonly tensionInk: string;
  readonly low: string;
  readonly lowSoft: string;
  readonly lowInk: string;
  /**
   * The five moods, each in a colour of its own (owner's pick, 2026-12-14),
   * from very low to great: terracotta, orange, yellow, olive and a fresh
   * green. Three colours for five moods made "very low" and "low" one dot,
   * and "good" and "high" another. The lowest stays terracotta, never the
   * alarm red, and none is the record button's lime (the old green was that
   * lime exactly at night). `Soft` grounds a chosen mood and `Ink` writes its
   * word: the dots themselves are too light to read text in.
   */
  readonly mood1: string;
  readonly mood1Soft: string;
  readonly mood1Ink: string;
  readonly mood2: string;
  readonly mood2Soft: string;
  readonly mood2Ink: string;
  readonly mood3: string;
  readonly mood3Soft: string;
  readonly mood3Ink: string;
  readonly mood4: string;
  readonly mood4Soft: string;
  readonly mood4Ink: string;
  readonly mood5: string;
  readonly mood5Soft: string;
  readonly mood5Ink: string;
  /**
   * Every emotion — chips and names alike, a word of the person's own
   * included — in one blue (owner's word, 2026-10-01): the drawing's own blue,
   * the one it fixed for "lonely". The colour of an entry is its mood's.
   */
  readonly tag: string;
  /**
   * Deleting an entry, and the dot over something new (owner's word,
   * 2026-12-23). Red, and only ever a control's colour, never a feeling's.
   */
  readonly danger: string;
  /**
   * What a sheet lays over the screen behind it. Darker than the 42% two
   * sheets had, and now on every sheet (owner's word, 2026-10-01); darker
   * still at night, where a dark screen needs more to recede.
   */
  readonly scrim: string;
}

export const lightPalette: Palette = {
  canvas: '#FBF7F0',
  paper: '#FFFCF6',
  ink: '#16181D',
  inkSoft: '#6C6F78',
  inkFaint: '#8A8D95',
  line: '#E2DACB',
  lineSoft: '#F7F1E6',
  lineStrong: '#CFC7B8',
  accent: '#4433E0',
  accentSoft: '#E8E5FD',
  accentInk: '#3226BF',
  onAccent: '#FBF7F0',
  solid: '#16181D',
  onSolid: '#FBF7F0',
  panel: '#16181D',
  onPanel: '#FBF7F0',
  lime: '#D7F26B',
  limeSoft: '#EEF6D2',
  range: '#EFE8DC',
  tile: '#DFD9CB',
  tileInk: '#6C6F78',
  skeleton: '#EFE8DC',
  skeletonLift: '#F8F3E9',
  record: '#16181D',
  onRecord: '#FBF7F0',
  recordEdge: 'transparent',
  bar: 'rgba(251,247,240,0.86)',
  voiceSoft: '#E8E5FD',
  warm: '#D08700',
  warmSoft: '#F7EEDC',
  warmInk: '#8A5D12',
  calm: '#6F9B00',
  calmSoft: '#EEF6D2',
  calmInk: '#4A6800',
  tension: '#D08700',
  tensionSoft: '#F7EEDC',
  tensionInk: '#8A5D12',
  low: '#C0663A',
  lowSoft: '#F6E7DF',
  lowInk: '#8F4530',
  mood1: '#AE4E2A',
  mood1Soft: '#FFE6DC',
  mood1Ink: '#833F27',
  mood2: '#E08F40',
  mood2Soft: '#FFE8D6',
  mood2Ink: '#7C4608',
  mood3: '#E1B43E',
  mood3Soft: '#F7ECD3',
  mood3Ink: '#6D5000',
  mood4: '#7C9120',
  mood4Soft: '#E9F1D7',
  mood4Ink: '#4E5D0E',
  mood5: '#61B380',
  mood5Soft: '#DCF4E3',
  mood5Ink: '#1F643D',
  tag: '#2E7DE9',
  danger: '#D93A2E',
  scrim: 'rgba(10,12,16,0.6)',
};

/**
 * A separate palette, not an inversion. Evening is the main usage scenario:
 * the canvas stays a warm near-black rather than pure black, the ink stays
 * off-white, and every hue lightens because colour goes grey on dark grounds.
 *
 * `warm` and `tension` now resolve to the same amber in both themes rather
 * than only at night. The old rule kept honey for achievements alone; the new
 * identity gives achievement no colour at all, so the collision is no longer a
 * collision — but nothing may start reading amber as "well done" either.
 */
export const darkPalette: Palette = {
  canvas: '#14161B',
  paper: '#1B1E25',
  ink: '#F2EEE6',
  inkSoft: '#A9AEB8',
  inkFaint: '#8B9099',
  line: '#2C313B',
  lineSoft: '#232833',
  lineStrong: '#343943',
  accent: '#8B7BFF',
  accentSoft: '#232149',
  accentInk: '#A79BFF',
  onAccent: '#14161B',
  solid: '#F2EEE6',
  onSolid: '#14161B',
  panel: '#22262F',
  onPanel: '#F2EEE6',
  lime: '#AFD64A',
  limeSoft: '#27311C',
  range: '#262B34',
  tile: '#2A2F38',
  tileInk: '#A9AEB8',
  skeleton: '#232830',
  skeletonLift: '#2C313A',
  record: '#1F242D',
  onRecord: '#F2EEE6',
  recordEdge: '#39404B',
  bar: 'rgba(27,30,37,0.88)',
  voiceSoft: '#232149',
  warm: '#F0AE2E',
  warmSoft: '#2E2519',
  warmInk: '#F5C766',
  calm: '#AFD64A',
  calmSoft: '#27311C',
  calmInk: '#C4E176',
  tension: '#F0AE2E',
  tensionSoft: '#2E2519',
  tensionInk: '#F5C766',
  low: '#E0875C',
  lowSoft: '#2E1F1A',
  lowInk: '#EBA684',
  mood1: '#CF6D45',
  mood1Soft: '#36221A',
  mood1Ink: '#FFBEA3',
  mood2: '#FBA95B',
  mood2Soft: '#342415',
  mood2Ink: '#FCC494',
  mood3: '#FDD25F',
  mood3Soft: '#2F2713',
  mood3Ink: '#E9CE8C',
  mood4: '#95AA49',
  mood4Soft: '#252A16',
  mood4Ink: '#C9DA97',
  mood5: '#7BCC98',
  mood5Soft: '#192D20',
  mood5Ink: '#A3E3B8',
  tag: '#6BAEFF',
  danger: '#FF6B5F',
  scrim: 'rgba(0,0,0,0.7)',
};

/** An 8-grid, with 4 reserved for the gaps inside a control. */
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

/**
 * `pill` is a number large enough to round any height this app uses. React
 * Native has no percentage radius on a rectangle, so the design's 999px arrives
 * as a value that simply exceeds every control it lands on.
 */
export const radii = { card: 22, control: 999, pill: 999, tile: 18 } as const;

/** Anything a finger lands on. Icons may look smaller; the target may not. */
export const MIN_TAP_TARGET = 44;

/** List rows are tapped without aiming. */
export const LIST_ROW_HEIGHT = 52;

/**
 * Two families with a strict role split, as before — but the split moved. It
 * used to be serif for anything Vidlun says and sans for the interface. The
 * new identity carries the voice in a wide display face and sets every
 * readable line, prose included, in the text face. So the boundary is now
 * headline against text rather than voice against chrome.
 *
 * Unbounded also sets the figures. The old rule kept numbers out of the voice
 * face because a serif renders them unevenly; a geometric display face with
 * tabular figures does not have that problem.
 */
export const fonts = {
  // PostScript names: the files are built into the binary (see app.json), and
  // that is the name the system registers them under. Both platforms agree
  // because the files in assets/fonts are named the same way.
  display: 'Unbounded-Medium',
  displayLight: 'Unbounded-Regular',
  numeric: 'Unbounded-Medium',
  body: 'IBMPlexSans-Regular',
  label: 'IBMPlexSans-Medium',
  strong: 'IBMPlexSans-SemiBold',
} as const;

/**
 * How far Dynamic Type may enlarge each style, as a multiple of its size.
 *
 * The lines meant to be read — an entry, the narrative, body text — follow
 * the system all the way up: that is what the setting is for. The chrome
 * around them is capped: a headline at three times its size is one word per
 * line, and a plan card or the week strip has nowhere to grow into. The
 * line heights below use the same caps, so a style never gets a taller line
 * than the text the cap allows.
 */
export const typeScaleCap: Readonly<Record<keyof Typography, number>> = {
  hero: 1.2,
  display: 1.25,
  kicker: 1.3,
  lede: 1.5,
  numeric: 1.3,
  timer: 1.2,
  narrative: 2,
  quote: 2,
  body: 2,
  label: 1.4,
  secondary: 1.5,
  caption: 1.3,
};

export interface TextStyle {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly letterSpacing?: number;
  readonly textTransform?: 'uppercase';
  /**
   * Not `readonly`, against the rule everywhere else here: React Native types
   * this as a mutable array, and a readonly tuple will not spread into a
   * `TextInput` style.
   */
  readonly fontVariant?: ['tabular-nums'];
}

export interface Typography {
  /** Unbounded. Headlines, and the one line a screen is about. */
  readonly hero: TextStyle;
  readonly display: TextStyle;
  /** Unbounded at its lighter weight: the small label above a headline. */
  readonly kicker: TextStyle;
  /** The paragraph under a headline, one step above body. */
  readonly lede: TextStyle;
  /** Unbounded again, with tabular figures. Never for words. */
  readonly numeric: TextStyle;
  /** The elapsed clock while recording. Large, light, and it must not jog. */
  readonly timer: TextStyle;
  /** IBM Plex Sans. Everything meant to be read. */
  readonly narrative: TextStyle;
  readonly quote: TextStyle;
  readonly body: TextStyle;
  readonly label: TextStyle;
  readonly secondary: TextStyle;
  readonly caption: TextStyle;
}

/**
 * Line heights are the drawing's ratios at the drawing's size. React Native
 * multiplies both the size and the line height by the Dynamic Type factor
 * (capped per style by `typeScaleCap`, through AppText), so nothing here may
 * scale them too: doing so once put every large-type line twice as far apart
 * as the text it carried. Nothing here sets a fixed height.
 */
export function createTypography(): Typography {
  const scaled = (size: number, ratio: number): number => Math.round(size * ratio);

  return {
    // Unbounded is a wide face; without the negative tracking the headline
    // reads as spaced-out rather than set.
    hero: { fontFamily: fonts.display, fontSize: 31, lineHeight: scaled(31, 1.16), letterSpacing: -0.9 },
    display: { fontFamily: fonts.display, fontSize: 27, lineHeight: scaled(27, 1.15), letterSpacing: -0.8 },
    kicker: { fontFamily: fonts.displayLight, fontSize: 19, lineHeight: scaled(19, 1.3), letterSpacing: -0.2 },
    lede: { fontFamily: fonts.body, fontSize: 17, lineHeight: scaled(17, 1.55) },
    numeric: {
      fontFamily: fonts.numeric,
      fontSize: 16,
      lineHeight: scaled(16, 1.2),
      fontVariant: ['tabular-nums'],
    },
    timer: {
      fontFamily: fonts.displayLight,
      fontSize: 36,
      lineHeight: scaled(36, 1.2),
      letterSpacing: -0.7,
      fontVariant: ['tabular-nums'],
    },
    narrative: { fontFamily: fonts.body, fontSize: 15, lineHeight: scaled(15, 1.6) },
    // The transcript keeps its 16, alone among the text styles: people re-read
    // their own entries at night, and this is the line they come back to.
    quote: { fontFamily: fonts.body, fontSize: 16, lineHeight: scaled(16, 1.6) },
    body: { fontFamily: fonts.body, fontSize: 15, lineHeight: scaled(15, 1.6) },
    label: { fontFamily: fonts.label, fontSize: 15, lineHeight: scaled(15, 1.4) },
    secondary: { fontFamily: fonts.body, fontSize: 14, lineHeight: scaled(14, 1.5) },
    // The eyebrow above a block: 13 with a tenth of an em of tracking, which
    // is what makes uppercase readable rather than shouted.
    caption: {
      fontFamily: fonts.body,
      fontSize: 13,
      lineHeight: scaled(13, 1.4),
      letterSpacing: 1.3,
      textTransform: 'uppercase',
    },
  };
}

/** Predictable and alive, without bounce. */
export const SPRING = { damping: 18, stiffness: 220, mass: 0.9 } as const;
