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

/**
 * Which five are worn, and the person's own five whether worn or not: a look
 * back at the app's colours does not cost anyone the ones they put together.
 */
export interface MoodColours {
  readonly worn: 'default' | 'own';
  readonly own: MoodPalette;
}

export const DEFAULT_MOOD_COLOURS: MoodColours = { worn: 'default', own: DEFAULT_MOOD_PALETTE };

/** The five colours on screen now. */
export function wornPalette(colours: MoodColours): MoodPalette {
  return colours.worn === 'own' ? colours.own : DEFAULT_MOOD_PALETTE;
}

/**
 * A mood given a colour, and the person's own five worn from then on. It
 * starts from the five on screen, so one tap changes one mood and not the
 * others with it. A colour another mood has already is traded for the one this
 * mood had: two moods in one colour would be one mood on every chart.
 */
export function withMoodColour(colours: MoodColours, mood: number, colour: MoodColour): MoodColours {
  const worn = wornPalette(colours);
  const before = worn[mood - 1];

  if (before === undefined || before === colour) {
    return colours;
  }

  const own = worn.map((each, at) => {
    if (at === mood - 1) {
      return colour;
    }

    return each === colour ? before : each;
  });

  return isMoodPalette(own) ? { worn: 'own', own } : colours;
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
