import { DEFAULT_MOOD_PALETTE, MOOD_COLOURS, type MoodColour, type MoodPalette } from '@/domain/entities/MoodColours';
import { moodDot, withMoodColours } from '@/presentation/theme/moodShades';
import { darkPalette, lightPalette } from '@/presentation/theme/tokens';

const THEMES = [
  ['by day', lightPalette, 'light'],
  ['at night', darkPalette, 'dark'],
] as const;

/** Every colour worn by some mood, five at a time. */
const SPREAD: readonly MoodPalette[] = [
  ['terracotta', 'orange', 'yellow', 'olive', 'green'],
  ['teal', 'sky', 'denim', 'lavender', 'plum'],
  ['pink', 'stone', 'terracotta', 'orange', 'yellow'],
];

type Triple = readonly [number, number, number];

function linear(hex: string): Triple {
  const value = Number.parseInt(hex.slice(1), 16);
  const [red, green, blue] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const share = channel / 255;

    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });

  return [red ?? 0, green ?? 0, blue ?? 0];
}

function contrast(one: string, other: string): number {
  const [first = 0, second = 0] = [one, other].map((hex) => {
    const [red, green, blue] = linear(hex);

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  });

  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/** How different two colours look: their distance in OKLab, where equal steps look equal. */
function apart(one: string, other: string): number {
  const [a, b] = [one, other].map((hex): Triple => {
    const [red, green, blue] = linear(hex);
    const l = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
    const m = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
    const s = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);

    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  });

  return a === undefined || b === undefined ? 0 : Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

describe('the colours a mood can be given', () => {
  it.each(THEMES)("leaves the app's own palette as it is %s", (_, palette, scheme) => {
    expect(withMoodColours(palette, DEFAULT_MOOD_PALETTE, scheme)).toEqual(palette);
  });

  it.each(THEMES)('puts each mood in its colour and touches nothing else %s', (_, palette, scheme) => {
    const worn = withMoodColours(palette, ['plum', 'denim', 'lavender', 'sky', 'yellow'], scheme);

    expect([worn.mood1, worn.mood2, worn.mood3, worn.mood4, worn.mood5]).toEqual(
      (['plum', 'denim', 'lavender', 'sky', 'yellow'] as const).map((colour) => moodDot(colour, scheme)),
    );
    expect(Object.keys(worn).sort()).toEqual(Object.keys(palette).sort());
    expect({ lime: worn.lime, accent: worn.accent, danger: worn.danger, ink: worn.ink }).toEqual({
      lime: palette.lime,
      accent: palette.accent,
      danger: palette.danger,
      ink: palette.ink,
    });
  });

  it.each(THEMES)("writes a mood's word legibly in every one of them %s", (_, palette, scheme) => {
    for (const moods of SPREAD) {
      const worn = withMoodColours(palette, moods, scheme);

      for (const [ink, soft] of [
        [worn.mood1Ink, worn.mood1Soft],
        [worn.mood2Ink, worn.mood2Soft],
        [worn.mood3Ink, worn.mood3Soft],
        [worn.mood4Ink, worn.mood4Soft],
        [worn.mood5Ink, worn.mood5Soft],
      ] as const) {
        expect(contrast(ink, soft)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(ink, palette.canvas)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(ink, palette.paper)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(THEMES)("keeps any two as far apart as the app's orange and yellow %s", (_, _palette, scheme) => {
    const nearest = apart(moodDot('orange', scheme), moodDot('yellow', scheme));
    const pairs = MOOD_COLOURS.flatMap((one, at) =>
      MOOD_COLOURS.slice(at + 1).map((other): readonly [MoodColour, MoodColour] => [one, other]),
    );

    for (const [one, other] of pairs) {
      expect(apart(moodDot(one, scheme), moodDot(other, scheme))).toBeGreaterThanOrEqual(nearest - 0.0005);
    }
  });

  it.each(THEMES)("offers neither the alarm's red nor the record button's lime %s", (_, palette, scheme) => {
    for (const colour of MOOD_COLOURS) {
      const dot = moodDot(colour, scheme);
      const value = Number.parseInt(dot.slice(1), 16);
      const [red, green, blue] = [(value >> 16) & 255, (value >> 8) & 255, value & 255];

      expect(red > 200 && green < 70 && blue < 70).toBe(false);
      expect(dot.toUpperCase()).not.toBe(palette.danger.toUpperCase());
      expect(dot.toUpperCase()).not.toBe(palette.lime.toUpperCase());
    }
  });
});
