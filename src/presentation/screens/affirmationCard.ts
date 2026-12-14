/**
 * The picture an affirmation is shared as (owner's word, 2026-12-14: variant
 * A of the affirmation-sharing canvas): its colour, its shape as a pale
 * mark with its face, the words, and the name with the address. Measured in
 * the picture's own pixels; the screen scales it down for the preview.
 */
export type CardFormat = 'square' | 'story';

export interface CardFormatSpec {
  readonly width: number;
  readonly height: number;
  /** Room either side of the words. */
  readonly side: number;
  /** Sizes the words are tried at, largest first, until they fit. */
  readonly sizes: readonly number[];
  /** Line height as a share of the size. */
  readonly leading: number;
  /** More lines than this at a size and the next one down is tried. */
  readonly maxLines: number;
  /** The story sets everything on the middle; the square sets it from the left. */
  readonly centred: boolean;
  /** The shape's box. */
  readonly mark: number;
  readonly wordmark: number;
  readonly address: number;
  /** From the last line of the footer to the bottom edge. */
  readonly bottom: number;
}

export const CARD_FORMATS: Readonly<Record<CardFormat, CardFormatSpec>> = {
  square: {
    width: 1080,
    height: 1080,
    side: 88,
    sizes: [76, 66, 58],
    leading: 1.32,
    maxLines: 5,
    centred: false,
    mark: 380,
    wordmark: 44,
    address: 32,
    bottom: 72,
  },
  story: {
    width: 1080,
    height: 1920,
    side: 96,
    sizes: [84, 72, 62],
    leading: 1.36,
    maxLines: 7,
    centred: true,
    mark: 450,
    wordmark: 54,
    address: 39,
    bottom: 168,
  },
};

/* IBM Plex Sans's ascender and descender, as shares of its size. */
const ASCENT = 1.025;
const DESCENT = 0.275;
/* How far a capital rises above its baseline in Unbounded, as a share of the size. */
const CAP = 0.75;

/** The width the words wrap in. */
export function textWidth(format: CardFormat): number {
  const spec = CARD_FORMATS[format];

  return spec.width - 2 * spec.side;
}

export function lineHeightAt(format: CardFormat, size: number): number {
  return Math.round(size * CARD_FORMATS[format].leading);
}

/**
 * The next size to try after the words came out in `lineCount` lines at
 * `size`, or null when they fit — or when there is nothing smaller left, so
 * the words are set at the smallest rather than cut.
 */
export function smallerSize(format: CardFormat, size: number, lineCount: number): number | null {
  const spec = CARD_FORMATS[format];

  if (lineCount <= spec.maxLines) {
    return null;
  }

  return spec.sizes.find((each) => each < size) ?? null;
}

export interface CardText {
  readonly x: number;
  readonly baseline: number;
  readonly size: number;
  readonly anchor: 'start' | 'middle' | 'end';
}

export interface CardLayout {
  /** The shape's box. */
  readonly mark: { readonly x: number; readonly y: number; readonly size: number };
  /** One per line of the words. */
  readonly lines: readonly CardText[];
  readonly wordmark: CardText;
  readonly address: CardText;
}

/** Where everything goes for words set at `size` over `lineCount` lines. */
export function layoutCard(format: CardFormat, size: number, lineCount: number): CardLayout {
  return format === 'square' ? squareLayout(size, lineCount) : storyLayout(size, lineCount);
}

/** The square: the mark in the top corner, the words above the footer, set from the left. */
function squareLayout(size: number, lineCount: number): CardLayout {
  const spec = CARD_FORMATS.square;
  const footer = spec.height - spec.bottom;
  const lineHeight = lineHeightAt('square', size);
  const textBottom = footer - spec.wordmark * CAP - 68;
  const textTop = textBottom - lineCount * lineHeight;

  return {
    mark: { x: 28, y: 28, size: spec.mark },
    lines: baselines(textTop, lineCount, lineHeight, size).map((baseline) => ({
      x: spec.side,
      baseline,
      size,
      anchor: 'start',
    })),
    wordmark: { x: spec.side, baseline: footer, size: spec.wordmark, anchor: 'start' },
    address: { x: spec.width - spec.side, baseline: footer, size: spec.address, anchor: 'end' },
  };
}

/** The story: the mark over the words, the two together a little above the middle, all centred. */
function storyLayout(size: number, lineCount: number): CardLayout {
  const spec = CARD_FORMATS.story;
  const middle = spec.width / 2;
  const address = spec.height - spec.bottom;
  const wordmark = address - Math.round(spec.address * 1.6);
  const lineHeight = lineHeightAt('story', size);
  const top = 210;
  const roomBottom = wordmark - spec.wordmark * CAP - 120;
  const group = spec.mark + 66 + lineCount * lineHeight;
  // As drawn: the space above the group is to the space below it as 1 to 1.3.
  const groupTop = top + Math.max(0, roomBottom - top - group) / 2.3;
  const textTop = groupTop + spec.mark + 66;

  return {
    mark: { x: middle - spec.mark / 2, y: groupTop, size: spec.mark },
    lines: baselines(textTop, lineCount, lineHeight, size).map((baseline) => ({
      x: middle,
      baseline,
      size,
      anchor: 'middle',
    })),
    wordmark: { x: middle, baseline: wordmark, size: spec.wordmark, anchor: 'middle' },
    address: { x: middle, baseline: address, size: spec.address, anchor: 'middle' },
  };
}

/** Each line's baseline, its glyphs centred in its line box the way the screen sets them. */
function baselines(top: number, count: number, lineHeight: number, size: number): readonly number[] {
  const inBox = (lineHeight - (ASCENT + DESCENT) * size) / 2 + ASCENT * size;

  return Array.from({ length: count }, (_, at) => Math.round(top + at * lineHeight + inBox));
}
