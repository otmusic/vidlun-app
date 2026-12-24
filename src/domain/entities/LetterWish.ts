/** What became of a wish, in the person's own answer: four plain words, never a score. */
export type WishAnswer = 'cameTrue' | 'partly' | 'notYet' | 'letGo';

/**
 * One thing the person wished for in a letter to their future self, asked
 * about in the letter's own card once it is opened (owner's pick,
 * 2026-12-22, canvas boards LetterOneA1-3).
 */
export interface LetterWish {
  readonly id: string;
  /** The wish on its own, as a title: "Finish the renovation". */
  readonly text: string;
  /** The letter's own words it comes from, exactly as they stand in it; null for one added by hand. */
  readonly quote: string | null;
  /**
   * Null until it is asked about. "Skipped" was passed over or taken off the
   * card: it was not a wish, or not one to answer. It is kept, so the letter
   * is not asked about it again, and shown nowhere.
   */
  readonly answer: WishAnswer | 'skipped' | null;
}

/** How long a wish typed by hand may be: a line or two of the card. */
export const LETTER_WISH_MAX = 80;

/** How many wishes one letter is asked about at most. More would read as a form. */
export const LETTER_WISHES_MAX = 5;

/** The first wish still to be asked about; null once every one was. */
export function nextToAsk(wishes: readonly LetterWish[]): LetterWish | null {
  return wishes.find((wish) => wish.answer === null) ?? null;
}

interface Word {
  readonly key: string;
  readonly from: number;
  readonly to: number;
}

const WORD = /[\p{L}\p{N}]+(?:['\u2019\u02BC-][\p{L}\p{N}]+)*/gu;
const APOSTROPHES = /['\u2019\u02BC]/g;
/** What closes a sentence stays with its last word, so a whole sentence is quoted as one. */
const CLOSING = /^[.!?\u2026]+/;

/**
 * The stretch of the letter a quote names, as the letter has it; null when
 * the letter does not say it. The model is asked to copy the words exactly
 * and sometimes mends one on the way, so four words in five have to be the
 * letter's, each in its place. Less would let a made-up wish in on "I want
 * to" and "the" alone. Nothing is ever shown as the person's words that is not in the
 * letter.
 */
export function quotedIn(letter: string, quote: string): string | null {
  const said = wordsOf(letter);
  const asked = wordsOf(quote);
  let best: readonly Word[] = [];

  // The quote laid along the letter from every word of it, a little before its start included.
  for (let from = 1 - asked.length; from < said.length; from += 1) {
    const shared = asked.flatMap((word, at) => {
      const there = said[from + at];

      return there !== undefined && alike(there.key, word.key) ? [there] : [];
    });

    if (shared.length > best.length) {
      best = shared;
    }
  }

  const first = best[0];
  const last = best[best.length - 1];

  // One shared word is a coincidence, unless the quote is that word.
  if (
    first === undefined ||
    last === undefined ||
    best.length * 5 < asked.length * 4 ||
    (best.length === 1 && asked.length > 1)
  ) {
    return null;
  }

  return letter.slice(first.from, last.to + (CLOSING.exec(letter.slice(last.to))?.[0].length ?? 0));
}

/** The same word, or the same one with another ending: the most common thing the model mends. */
function alike(one: string, other: string): boolean {
  if (one === other) {
    return true;
  }

  const longer = Math.max(one.length, other.length);
  let shared = 0;

  while (shared < longer && one[shared] === other[shared]) {
    shared += 1;
  }

  return shared >= 4 && shared >= longer - 2;
}

function wordsOf(text: string): readonly Word[] {
  return [...text.matchAll(WORD)].map((match) => ({
    key: match[0].toLowerCase().replace(APOSTROPHES, ''),
    from: match.index,
    to: match.index + match[0].length,
  }));
}
