/**
 * The colours a mood can wear (owner's word, 2026-12-28), named rather than
 * stored as numbers: each has a value by day and one at night, and those live
 * with the theme. No red among them, so no mood is ever an alarm (§7.1), and
 * not the record button's lime. In the order they are offered: the app's own
 * five first, lowest mood to highest, then the seven beside them.
 */
export const MOOD_COLOURS = [
  'terracotta',
  'orange',
  'yellow',
  'olive',
  'green',
  'teal',
  'sky',
  'denim',
  'lavender',
  'plum',
  'pink',
  'stone',
] as const;

export type MoodColour = (typeof MOOD_COLOURS)[number];

/** One colour for each of the five moods, lowest first. */
export type MoodPalette = readonly [MoodColour, MoodColour, MoodColour, MoodColour, MoodColour];

/** The app's own five (owner's pick, 2026-12-14). */
export const DEFAULT_MOOD_PALETTE: MoodPalette = ['terracotta', 'orange', 'yellow', 'olive', 'green'];

/** The person's own word for each of the five moods, lowest first; an empty one leaves the app's word. */
export type MoodNames = readonly [string, string, string, string, string];

export const NO_MOOD_NAMES: MoodNames = ['', '', '', '', ''];

/**
 * As long as a name can be and still fit under a chart. Never below the app's
 * own longest, which is sixteen: that word stands in the field to be written
 * over, and a shorter limit would cut it at the first letter typed.
 */
export const MOOD_NAME_MAX = 16;

/**
 * How the five moods look and what they are called: the app's way or the
 * person's own (names since 2026-12-28, owner's word). The person's own is
 * kept whether worn or not: a look back at the app's does not cost anyone what
 * they put together. Neither says which mood is higher; the order is the
 * scale's and stays.
 */
export interface MoodColours {
  readonly worn: 'default' | 'own';
  readonly own: MoodPalette;
  readonly names: MoodNames;
}

export const DEFAULT_MOOD_COLOURS: MoodColours = {
  worn: 'default',
  own: DEFAULT_MOOD_PALETTE,
  names: NO_MOOD_NAMES,
};

/** The five colours on screen now. */
export function wornPalette(colours: MoodColours): MoodPalette {
  return colours.worn === 'own' ? colours.own : DEFAULT_MOOD_PALETTE;
}

/** The names on screen now; an empty one is the app's word. */
export function wornNames(colours: MoodColours): MoodNames {
  return colours.worn === 'own' ? colours.names : NO_MOOD_NAMES;
}

/**
 * A mood given a colour, and the person's own worn from then on. It goes on
 * top of what they had put together before, worn or not, so a pick made while
 * looking at the app's colours never writes the rest over. A colour another
 * mood has already is traded for the one this mood had: two moods in one
 * colour would be one mood on every chart.
 */
export function withMoodColour(colours: MoodColours, mood: number, colour: MoodColour): MoodColours {
  const before = colours.own[mood - 1];

  if (before === undefined || wornPalette(colours)[mood - 1] === colour) {
    return colours;
  }

  const own = colours.own.map((each, at) => {
    if (at === mood - 1) {
      return colour;
    }

    return each === colour ? before : each;
  });

  return isMoodPalette(own) ? { ...colours, worn: 'own', own } : colours;
}

/** A mood called something else, or with an empty name what the app calls it; the person's own is worn from then on. */
export function withMoodName(colours: MoodColours, mood: number, name: string): MoodColours {
  const tidy = tidyMoodName(name);
  const shown = wornNames(colours)[mood - 1];

  if (shown === undefined || shown === tidy) {
    return colours;
  }

  const [lowest, low, even, good, high] = colours.names;
  const at = (slot: number, before: string): string => (slot === mood ? tidy : before);

  return {
    ...colours,
    worn: 'own',
    names: [at(1, lowest), at(2, low), at(3, even), at(4, good), at(5, high)],
  };
}

/** One line of it, no longer than fits, with no spaces at the ends. */
export function tidyMoodName(name: string): string {
  return Array.from(name.replace(/\s+/g, ' ').trim()).slice(0, MOOD_NAME_MAX).join('').trim();
}

/** Whether the person has put anything of their own together, worn now or not. */
export function hasOwnMoods(colours: MoodColours): boolean {
  return (
    colours.names.some((name) => name !== '') || colours.own.some((colour, at) => colour !== DEFAULT_MOOD_PALETTE[at])
  );
}

/** Five known colours, each different: what a stored palette has to be to be worn. */
export function isMoodPalette(value: unknown): value is MoodPalette {
  return (
    Array.isArray(value) &&
    value.length === DEFAULT_MOOD_PALETTE.length &&
    value.every((each) => (MOOD_COLOURS as readonly unknown[]).includes(each)) &&
    new Set(value).size === value.length
  );
}
