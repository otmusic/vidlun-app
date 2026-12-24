import type { FutureLetter } from '@/domain/entities/FutureLetter';
import { nextToAsk, type LetterWish, type WishAnswer } from '@/domain/entities/LetterWish';
import type { TextMatch } from '@/domain/value-objects/SearchQuery';
import type { TranslationKey } from '@/i18n';

import type { LetterWishes } from '../hooks/useLetterFlow';

/** What the lower part of an opened letter shows (canvas boards LetterOneA1-3 and LetterOneStates). */
export interface WishesFace {
  /** Every wish there is something to say about: answered, or still to be. */
  readonly wishes: readonly LetterWish[];
  /** Why there may be more of them than shown; null once the letter was read. */
  readonly waiting: 'reading' | 'offline' | 'failed' | null;
  /** The way to add one by hand: the first, or one more once the rest are answered. */
  readonly adding: 'first' | 'more' | null;
}

/** Null where there is nothing there: the wishes are not this letter's, or it has no words to read. */
export function wishesFace(letter: Pick<FutureLetter, 'id' | 'text'>, known: LetterWishes | null): WishesFace | null {
  if (known === null || known.letterId !== letter.id || letter.text.trim().length === 0) {
    return null;
  }

  const wishes = known.list.filter((wish) => wish.answer !== 'skipped');
  const waiting = known.reading === 'done' ? null : known.reading;

  return { wishes, waiting, adding: addingTo(wishes, waiting) };
}

/**
 * Whether the way on from the letter is there: at once under a letter with
 * goals (owner's word, 2026-12-24), and under one without them once it has
 * been heard or read, as the invitation to answer it always was. Not while
 * such a letter is still being read for its goals: they come first.
 */
export function goesOn(face: WishesFace | null, heard: boolean): boolean {
  return (face !== null && face.wishes.length > 0) || (heard && face?.waiting !== 'reading');
}

function addingTo(wishes: readonly LetterWish[], waiting: WishesFace['waiting']): WishesFace['adding'] {
  // While the letter is read, and while one of its wishes waits for an answer, that comes first.
  if (waiting === 'reading' || nextToAsk(wishes) !== null) {
    return null;
  }

  return wishes.length === 0 ? 'first' : 'more';
}

/**
 * Which wish stands open: one picked by a tap or come to after an answer,
 * none where the person closed it, and otherwise the first still to be
 * answered, so one found or added later opens by itself.
 */
export type OpenWish = { readonly id: string } | 'closed' | 'first';

export function wishOpen(wishes: readonly LetterWish[], open: OpenWish): LetterWish | null {
  if (open === 'closed') {
    return null;
  }

  const picked = open === 'first' ? undefined : wishes.find((wish) => wish.id === open.id);

  return picked ?? nextToAsk(wishes);
}

/** What opens once this wish is answered: the next one unanswered after it, or the first above it. */
export function afterWish(wishes: readonly LetterWish[], id: string): OpenWish {
  const at = wishes.findIndex((wish) => wish.id === id);
  const next = nextToAsk(wishes.slice(at + 1));

  return next === null ? 'first' : { id: next.id };
}

/** Where the letter says it, to be lit in its text; nowhere for a wish added by hand. */
export function wishInLetter(letter: string, wish: LetterWish | null): readonly TextMatch[] {
  const quote = wish?.quote ?? null;
  const start = quote === null ? -1 : letter.indexOf(quote);

  return quote === null || start < 0 ? [] : [{ start, end: start + quote.length }];
}

/** The answers in the order they are offered, each in the one word it is shown by afterwards. */
export const WISH_ANSWERS: readonly WishAnswer[] = ['cameTrue', 'partly', 'notYet', 'letGo'];

const WORDS: Readonly<Record<WishAnswer, TranslationKey>> = {
  cameTrue: 'letter.wishCameTrue',
  partly: 'letter.wishPartly',
  notYet: 'letter.wishNotYet',
  letGo: 'letter.wishLetGo',
};

export function answerWord(answer: WishAnswer): TranslationKey {
  return WORDS[answer];
}
