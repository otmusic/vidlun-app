import type { CaptureStage } from '../hooks/useCaptureFlow';
import { stepBefore, type LetterStep } from '../hooks/letterSteps';

/**
 * The screens kept under the one on top, so a swipe back shows where it goes
 * and lands there as it was left, scroll and all (owner's word, 2026-11-24).
 * Only screens that hold nothing playing: a month heard in its own voice, or
 * a card with its take, would go on sounding under the page above them.
 */
const KEPT_UNDER: ReadonlySet<string> = new Set([
  'idle',
  'history',
  'stats',
  'months',
  'topics',
  'topic',
  'subscription',
  'letters',
]);

/** An opened letter's pages, each a screen of its own (owner's word, 2026-12-24). */
const LETTER_PAGES: Readonly<Record<LetterStep, string>> = {
  letter: 'letter',
  reply: 'letterReply',
  next: 'letterNext',
};

/** How many screens are remembered: a letter's three pages and the one it was opened from. */
const DEPTH = 4;

/** The screens an entry is answered on. */
const ANSWERED_ON: ReadonlySet<string> = new Set(['turn', 'reflecting']);

/**
 * The stages an answered entry passes through while it is written. From a
 * card they are not screens of their own: drawing the processing screen for
 * those few frames read as the entry being read all over again (2026-12-08).
 */
const WRITING: ReadonlySet<string> = new Set(['saving', 'processing']);

/** Which screen a stage is: an entry's page is one per entry, a letter's is one per page, the rest are one per kind. */
export function screenKeyOf(stage: CaptureStage): string {
  if (stage.kind === 'letter') {
    return LETTER_PAGES[stage.step];
  }

  return stage.kind === 'detail' ? `detail:${stage.entry.id}` : stage.kind;
}

/** The screen a stage's back button and swipe go to; null where they go nowhere, or somewhere not kept. */
export function backKeyOf(stage: CaptureStage): string | null {
  switch (stage.kind) {
    // A reply goes back to its letter (2026-12-17), which is never kept under it.
    case 'writing':
      return stage.reply === undefined ? 'idle' : screenKeyOf(stage.reply);
    case 'subscription':
      return 'idle';
    case 'month':
      return stage.from;
    case 'months':
    case 'topics':
    case 'vocabulary':
      return 'stats';
    case 'topic':
      return stage.from.kind;
    case 'legal':
      return 'subscription';
    case 'detail':
      return stage.backTo === null ? stage.from : stage.backTo.kind;
    case 'letter': {
      const before = stepBefore(stage.step);

      return before === null ? stage.from : LETTER_PAGES[before];
    }
    case 'letters':
    case 'moodColours':
      return 'settings';
    default:
      return null;
  }
}

/**
 * The stack once `next` is on screen: the same screen updated in place, the
 * one under it come back to, or a screen opened over the top. Anything else
 * starts again from `next` alone. An answered card being written stays as it
 * stood, until "saved" or the failure replaces it.
 */
export function nextStack(stack: readonly CaptureStage[], next: CaptureStage): readonly CaptureStage[] {
  const key = screenKeyOf(next);
  const top = stack[stack.length - 1];
  const below = stack[stack.length - 2];

  if (top !== undefined && ANSWERED_ON.has(top.kind) && WRITING.has(next.kind)) {
    return stack;
  }

  if (top !== undefined && screenKeyOf(top) === key) {
    return [...stack.slice(0, -1), next];
  }

  if (below !== undefined && screenKeyOf(below) === key) {
    return [...stack.slice(0, -2), next];
  }

  /*
   * "Me" is kept under the mood colours alone: their row is far down the
   * page, and going back has to find it there, in the colours just chosen.
   *
   * A letter is not kept under a take or a text begun from it, only under its
   * own later pages, where its voice is stopped: going back finds it scrolled
   * and unfolded as it was.
   */
  if (
    top !== undefined &&
    (KEPT_UNDER.has(screenKeyOf(top)) ||
      next.kind === 'moodColours' ||
      (next.kind === 'letter' && next.step !== 'letter')) &&
    backKeyOf(next) === screenKeyOf(top)
  ) {
    return [...stack, next].slice(-DEPTH);
  }

  return [next];
}

/**
 * The screens drawn: the top one and the one under it, for a swipe back to
 * show. Over a letter's later pages the letter stays drawn too, however many
 * lie between: it is come back to as it was left, scroll and all.
 */
export function drawnOf(stack: readonly CaptureStage[]): readonly CaptureStage[] {
  const top = stack[stack.length - 1];
  const letter = top?.kind === 'letter' ? stack.findIndex((stage) => stage.kind === 'letter') : stack.length;

  return stack.slice(Math.max(0, Math.min(stack.length - 2, letter)));
}
