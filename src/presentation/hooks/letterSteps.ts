/**
 * The pages of an opened letter, in the order they are gone through (owner's
 * word, 2026-12-24): the letter with its goals, the reply, the next letter.
 * The same for every letter, with goals or without: a reply under the letter
 * was a scroll away, and the way on stood over it.
 */
export type LetterStep = 'letter' | 'reply' | 'next';

const ORDER: readonly LetterStep[] = ['letter', 'reply', 'next'];

/** The pages this letter has: the next one is offered only while no other letter waits. */
export function letterSteps(offersNext: boolean): readonly LetterStep[] {
  return offersNext ? ORDER : ORDER.slice(0, -1);
}

export function stepAfter(step: LetterStep): LetterStep | null {
  return ORDER[ORDER.indexOf(step) + 1] ?? null;
}

export function stepBefore(step: LetterStep): LetterStep | null {
  return ORDER[ORDER.indexOf(step) - 1] ?? null;
}
