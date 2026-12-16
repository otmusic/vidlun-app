import { MOOD_SCORE_MAX, MOOD_SCORE_MIN } from '@/domain/value-objects/MoodScore';

/**
 * The geometry of the week's mood chart, shared by its bars and its line so
 * that switching between them moves nothing but the marks (owner's word,
 * 2026-12-14). Kept apart from the component so it can be tested in Node.
 */

/** The column the five mood dots stand in, left of the days. */
export const AXIS_WIDTH = 22;

/** The plot's height. 156 is the drawing's chart height, kept. */
export const PLOT_HEIGHT = 156;

/** Where the top mood sits, below the plot's top edge. */
const TOP = 10;

/** Where the lowest mood sits; bars start lower, at the baseline. */
const LOWEST = 134;

/** The bars' foot and the line a day without entries is a dot on. */
export const BASELINE = 150;

/** How far down the plot a mood sits; a day's average falls between levels. */
export function levelOf(mood: number): number {
  const step = (LOWEST - TOP) / (MOOD_SCORE_MAX - MOOD_SCORE_MIN);

  return TOP + (MOOD_SCORE_MAX - mood) * step;
}

/** The middle of a day's column, right of the mood dots. */
export function dayCentre(at: number, days: number, width: number): number {
  const column = (width - AXIS_WIDTH) / days;

  return AXIS_WIDTH + column * (at + 0.5);
}

/**
 * Days in a row are one solid line; a day without entries breaks it, and the
 * days on either side are joined by a dashed bridge instead, so the line never
 * pretends to know how a day nobody wrote about went.
 */
export function lineRuns(moods: readonly (number | null)[]): {
  readonly runs: readonly (readonly number[])[];
  readonly bridges: readonly (readonly [number, number])[];
} {
  const runs: number[][] = [];
  let current: number[] = [];

  moods.forEach((mood, at) => {
    if (mood === null) {
      if (current.length > 0) {
        runs.push(current);
        current = [];
      }

      return;
    }

    current.push(at);
  });

  if (current.length > 0) {
    runs.push(current);
  }

  const bridges: [number, number][] = [];

  for (let at = 1; at < runs.length; at += 1) {
    const before = runs[at - 1];
    const after = runs[at];

    if (before !== undefined && after !== undefined) {
      bridges.push([before[before.length - 1] ?? 0, after[0] ?? 0]);
    }
  }

  return { runs, bridges };
}

/**
 * The ground under the line, down to the baseline (owner's word, 2026-12-16,
 * after another app's chart): the given points in order, then straight
 * down, along the baseline and back up. The chart lays it twice: once, pale,
 * from the first day with entries to the last, dashed bridges included
 * (laid under the solid runs alone, a month of scattered days became a row
 * of thin posts), and again under each solid run, so a bridge's ground is
 * paler than a run's, as its line is dashed (owner's word, the same day).
 */
export function groundUnder(points: readonly (readonly [number, number])[]): string {
  const first = points[0];
  const last = points[points.length - 1];

  if (first === undefined || last === undefined || points.length < 2) {
    return '';
  }

  const along = points.map(([x, y], step) => `${step === 0 ? 'M' : 'L'}${String(x)} ${String(y)}`).join(' ');

  return `${along} L${String(last[0])} ${String(BASELINE)} L${String(first[0])} ${String(BASELINE)} Z`;
}

/**
 * Where each mood's colour stands in the ground's gradient, top to bottom:
 * the gradient runs from the top mood's level to the baseline, so the ground
 * at any height is the colour of the mood that height means.
 */
export function groundStops(levels: readonly number[]): readonly { readonly mood: number; readonly offset: number }[] {
  const top = levelOf(MOOD_SCORE_MAX);

  return levels.map((mood) => ({ mood, offset: (levelOf(mood) - top) / (BASELINE - top) }));
}

/**
 * How opaque a layer over another of opacity `under` has to be for the two
 * together to read as `total`. The run's ground lies over the bridge's
 * rather than beside it, so no seam shows where a run meets a bridge.
 */
export function layeredOpacity(total: number, under: number): number {
  if (under >= 1 || total <= under) {
    return 0;
  }

  return (total - under) / (1 - under);
}

/** A bar never grows past this, however wide the phone. */
const BAR_MAX_WIDTH = 26;

/** A column narrower than this is a month's: its bar takes two thirds of it rather than all but 12. */
const NARROW_COLUMN = 24;

/**
 * How big a day's marks are for the width a day gets: a week's wide bars and
 * large dots, a month's slim ones (owner's pick, 2026-12-15), from the same
 * rules so the two read as one chart.
 */
export function marksFor(
  days: number,
  width: number,
): {
  readonly bar: number;
  readonly barRadius: number;
  readonly dot: number;
  readonly dotRing: number;
  readonly emptyDot: number;
} {
  const column = (width - AXIS_WIDTH) / days;
  const bar = Math.min(BAR_MAX_WIDTH, column > NARROW_COLUMN ? column - 12 : column * 0.66);
  const dot = Math.min(7, column * 0.5);

  return {
    bar,
    barRadius: Math.min(7, bar / 2),
    dot,
    dotRing: dot > 5 ? 3 : 2,
    emptyDot: Math.min(2.5, column * 0.2),
  };
}

/** The day under a touch at `x`, the nearest one when the touch is off either end. */
export function dayAt(x: number, days: number, width: number): number {
  const column = (width - AXIS_WIDTH) / days;

  return Math.min(days - 1, Math.max(0, Math.floor((x - AXIS_WIDTH) / column)));
}

/** The days a month names under its chart: the 1st and every seventh day after it. */
export function namedDaysOfMonth(days: number): readonly number[] {
  return Array.from({ length: Math.ceil(days / 7) }, (_unused, week) => week * 7).filter((at) => at < days);
}

/** Where a label `labelWidth` wide sits over `centre` without leaving a plot `width` wide. */
export function labelLeft(centre: number, labelWidth: number, width: number): number {
  return Math.min(Math.max(0, width - labelWidth), Math.max(0, centre - labelWidth / 2));
}
