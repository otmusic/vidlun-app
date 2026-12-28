import type { MoodColour, MoodPalette } from '@/domain/entities/MoodColours';

import type { ColorScheme } from './emotionColor';
import { darkPalette, lightPalette, type Palette } from './tokens';

/** A mood's colour in one theme: its dot, the ground when it is chosen, and the ink its word is written in. */
interface Shades {
  readonly dot: string;
  readonly soft: string;
  readonly ink: string;
}

type MoodSlot = 1 | 2 | 3 | 4 | 5;

/** The app's own five are read from the palettes, so they are written down once. */
function standing(slot: MoodSlot): Readonly<Record<ColorScheme, Shades>> {
  return { light: shadesIn(lightPalette, slot), dark: shadesIn(darkPalette, slot) };
}

function shadesIn(palette: Palette, slot: MoodSlot): Shades {
  return { dot: palette[`mood${slot}`], soft: palette[`mood${slot}Soft`], ink: palette[`mood${slot}Ink`] };
}

/**
 * Every colour a mood can be given (owner's pick, 2026-12-28), by day and at
 * night. A list rather than a wheel, so each one is checked: its word reads on
 * its ground in both themes, it is no nearer to another than the app's orange
 * is to its yellow, and none is the alarm's red, the record button's lime or
 * the emotions' blue.
 */
const MOOD_SHADES: Readonly<Record<MoodColour, Readonly<Record<ColorScheme, Shades>>>> = {
  terracotta: standing(1),
  orange: standing(2),
  yellow: standing(3),
  olive: standing(4),
  green: standing(5),
  teal: {
    light: { dot: '#209292', soft: '#D5F4F3', ink: '#005F5F' },
    dark: { dot: '#45AEAD', soft: '#0E2C2C', ink: '#8BE3E2' },
  },
  sky: {
    light: { dot: '#77BBDE', soft: '#D9F1FF', ink: '#0D5A79' },
    dark: { dot: '#94D8FC', soft: '#132935', ink: '#9ADBFD' },
  },
  denim: {
    light: { dot: '#4169A5', soft: '#E3EEFD', ink: '#2B528B' },
    dark: { dot: '#5B84C2', soft: '#1C2738', ink: '#B5D3FF' },
  },
  lavender: {
    light: { dot: '#A88FD6', soft: '#EFE9FD', ink: '#5C4383' },
    dark: { dot: '#C5ABF4', soft: '#292335', ink: '#D9C6FF' },
  },
  plum: {
    light: { dot: '#813F74', soft: '#FBE5F5', ink: '#76386A' },
    dark: { dot: '#9D598F', soft: '#31202D', ink: '#F5BCE7' },
  },
  pink: {
    light: { dot: '#E89BAC', soft: '#FFE6EA', ink: '#7D3A4B' },
    dark: { dot: '#FFBCCA', soft: '#351F24', ink: '#FEBCCA' },
  },
  stone: {
    light: { dot: '#968E83', soft: '#F0ECE8', ink: '#595148' },
    dark: { dot: '#B2A99F', soft: '#292622', ink: '#D8D0C4' },
  },
};

/** The dot a colour is offered as. */
export function moodDot(colour: MoodColour, scheme: ColorScheme): string {
  return MOOD_SHADES[colour][scheme].dot;
}

/**
 * The theme's palette with these five as its mood colours. Every screen takes
 * a mood's colour from the palette (`toneFor`), so the charts, the calendar,
 * the journal and the card change together, old entries included.
 */
export function withMoodColours(palette: Palette, moods: MoodPalette, scheme: ColorScheme): Palette {
  const shades = (at: 0 | 1 | 2 | 3 | 4): Shades => MOOD_SHADES[moods[at]][scheme];
  const [lowest, low, even, good, high] = [shades(0), shades(1), shades(2), shades(3), shades(4)] as const;

  return {
    ...palette,
    mood1: lowest.dot,
    mood1Soft: lowest.soft,
    mood1Ink: lowest.ink,
    mood2: low.dot,
    mood2Soft: low.soft,
    mood2Ink: low.ink,
    mood3: even.dot,
    mood3Soft: even.soft,
    mood3Ink: even.ink,
    mood4: good.dot,
    mood4Soft: good.soft,
    mood4Ink: good.ink,
    mood5: high.dot,
    mood5Soft: high.soft,
    mood5Ink: high.ink,
  };
}
