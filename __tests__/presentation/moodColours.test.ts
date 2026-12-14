import { MOOD_SCORE_MAX, MOOD_SCORE_MIN } from '@/domain/value-objects/MoodScore';
import { toneFor } from '@/presentation/components/emotionTone';
import { darkPalette, lightPalette, type Palette } from '@/presentation/theme/tokens';

const PALETTES: readonly (readonly [string, Palette])[] = [
  ['by day', lightPalette],
  ['at night', darkPalette],
];

const MOODS = Array.from({ length: MOOD_SCORE_MAX - MOOD_SCORE_MIN + 1 }, (_, at) => MOOD_SCORE_MIN + at);

function channels(hex: string): readonly [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);

  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function linear(channel: number): number {
  const share = channel / 255;

  return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [red, green, blue] = channels(hex);

  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

function contrast(one: string, other: string): number {
  const [first, second] = [luminance(one), luminance(other)];

  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

describe('the colour of a mood', () => {
  it.each(PALETTES)('gives each of the five moods a colour of its own %s', (_, palette) => {
    const colours = MOODS.map((mood) => palette[toneFor(mood)]);

    expect(new Set(colours).size).toBe(MOODS.length);
  });

  it("colours a day's average by the mood it is nearest to", () => {
    expect(toneFor(3.6)).toBe(toneFor(4));
    expect(toneFor(3.4)).toBe(toneFor(3));
    expect(toneFor(1.4)).toBe(toneFor(1));
    expect(toneFor(4.5)).toBe(toneFor(5));
  });

  it.each(PALETTES)("never paints a mood in the record button's lime %s", (_, palette) => {
    for (const mood of MOODS) {
      expect(palette[toneFor(mood)].toUpperCase()).not.toBe(palette.lime.toUpperCase());
    }
  });

  it.each(PALETTES)('keeps the lowest mood out of the alarm red %s', (_, palette) => {
    const [red, green, blue] = channels(palette[toneFor(MOOD_SCORE_MIN)]);

    expect(red > 200 && green < 70 && blue < 70).toBe(false);
    expect(palette[toneFor(MOOD_SCORE_MIN)]).not.toBe(palette.danger);
  });

  it.each(PALETTES)("writes a mood's word legibly on the page and on its own ground %s", (_, palette) => {
    for (const mood of MOODS) {
      const tone = toneFor(mood);

      expect(contrast(palette[`${tone}Ink`], palette.canvas)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette[`${tone}Ink`], palette[`${tone}Soft`])).toBeGreaterThanOrEqual(4.5);
    }
  });
});
