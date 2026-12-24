import type { LetterWish } from '@/domain/entities/LetterWish';
import { createTranslator } from '@/i18n';
import type { LetterWishes } from '@/presentation/hooks/useLetterFlow';
import {
  afterWish,
  answerWord,
  goesOn,
  WISH_ANSWERS,
  wishesFace,
  wishInLetter,
  wishOpen,
} from '@/presentation/screens/letterWishes';

const LETTER = { id: 'letter-1', text: 'This year I want to finish the renovation, see Mom more often. And draw!' };

function wish(id: string, answer: LetterWish['answer'] = null, quote: string | null = null): LetterWish {
  return { id, text: `Wish ${id}`, quote, answer };
}

function known(list: readonly LetterWish[], reading: LetterWishes['reading'] = 'done'): LetterWishes {
  return { letterId: 'letter-1', list, reading };
}

describe('the wishes under a letter', () => {
  it('are there with nothing to start, the answered and the unanswered in the letter\'s order', () => {
    const list = [wish('a', 'cameTrue'), wish('b'), wish('c', 'letGo')];

    expect(wishesFace(LETTER, known(list))).toEqual({ wishes: list, waiting: null, adding: null });
  });

  it('leave out one the person took away', () => {
    expect(wishesFace(LETTER, known([wish('a', 'skipped'), wish('b')]))?.wishes).toEqual([wish('b')]);
  });

  it('say how the reading stands, and offer to add one by hand only once it is over', () => {
    expect(wishesFace(LETTER, known([], 'reading'))).toEqual({ wishes: [], waiting: 'reading', adding: null });
    expect(wishesFace(LETTER, known([], 'offline'))).toEqual({ wishes: [], waiting: 'offline', adding: 'first' });
    expect(wishesFace(LETTER, known([], 'failed'))).toEqual({ wishes: [], waiting: 'failed', adding: 'first' });
  });

  it('offer to add the first where there is none, or none is left', () => {
    expect(wishesFace(LETTER, known([]))).toEqual({ wishes: [], waiting: null, adding: 'first' });
    expect(wishesFace(LETTER, known([wish('a', 'skipped')]))?.adding).toBe('first');
  });

  it('offer one more only after the last answer', () => {
    expect(wishesFace(LETTER, known([wish('a', 'partly'), wish('b')]))?.adding).toBeNull();
    expect(wishesFace(LETTER, known([wish('a', 'partly'), wish('b', 'notYet')]))?.adding).toBe('more');
  });

  it('are not there for another letter, or for one without words', () => {
    expect(wishesFace(LETTER, null)).toBeNull();
    expect(wishesFace({ ...LETTER, id: 'letter-2' }, known([]))).toBeNull();
    expect(wishesFace({ ...LETTER, text: ' ' }, known([]))).toBeNull();
  });
});

describe('the wish that stands open', () => {
  const list = [wish('a', 'cameTrue'), wish('b'), wish('c')];

  it('is the first still to be answered, until the person picks another or closes it', () => {
    expect(wishOpen(list, 'first')?.id).toBe('b');
    expect(wishOpen(list, { id: 'a' })?.id).toBe('a');
    expect(wishOpen(list, 'closed')).toBeNull();
  });

  it('is none once every one is answered', () => {
    expect(wishOpen([wish('a', 'cameTrue'), wish('b', 'letGo')], 'first')).toBeNull();
  });

  it('is the first left when the picked one was taken away', () => {
    expect(wishOpen(list, { id: 'gone' })?.id).toBe('b');
  });

  it('moves on to the next unanswered one, and back to one passed over', () => {
    expect(afterWish([wish('a'), wish('b'), wish('c')], 'a')).toEqual({ id: 'b' });
    expect(afterWish([wish('a'), wish('b', 'partly'), wish('c')], 'a')).toEqual({ id: 'c' });

    const passed = [wish('a'), wish('b', 'cameTrue')];

    expect(wishOpen(passed, afterWish(passed, 'b'))?.id).toBe('a');
  });

  it('closes after the last answer, and opens one that comes later', () => {
    const answered = [wish('a', 'cameTrue'), wish('b', 'partly')];
    const after = afterWish(answered, 'b');

    expect(wishOpen(answered, after)).toBeNull();
    expect(wishOpen([...answered, wish('c')], after)?.id).toBe('c');
  });
});

describe('the way on from an opened letter', () => {
  it('is there at once under a letter with goals, heard or not', () => {
    const face = wishesFace(LETTER, known([wish('a', 'cameTrue'), wish('b')]));

    expect(goesOn(face, false)).toBe(true);
    expect(goesOn(face, true)).toBe(true);
    // More of them may still be found, or not be.
    expect(goesOn(wishesFace(LETTER, known([wish('a')], 'reading')), false)).toBe(true);
    expect(goesOn(wishesFace(LETTER, known([wish('a')], 'offline')), false)).toBe(true);
  });

  it('comes to a letter without goals once it has been heard', () => {
    const none = wishesFace(LETTER, known([]));

    expect(goesOn(none, false)).toBe(false);
    expect(goesOn(none, true)).toBe(true);
    expect(goesOn(wishesFace(LETTER, known([wish('a', 'skipped')])), false)).toBe(false);
    // A letter with only its voice has nothing to look for goals in.
    expect(goesOn(null, false)).toBe(false);
    expect(goesOn(null, true)).toBe(true);
  });

  it('waits while the letter is read for its goals, and not for the internet', () => {
    expect(goesOn(wishesFace(LETTER, known([], 'reading')), true)).toBe(false);
    expect(goesOn(wishesFace(LETTER, known([], 'offline')), true)).toBe(true);
    expect(goesOn(wishesFace(LETTER, known([], 'failed')), true)).toBe(true);
  });
});

describe('a wish in the letter\'s words', () => {
  it('is lit where the letter says it', () => {
    const [match] = wishInLetter(LETTER.text, wish('a', null, 'see Mom more often'));

    expect(match === undefined ? null : LETTER.text.slice(match.start, match.end)).toBe('see Mom more often');
  });

  it('is nowhere for one added by hand, one the letter does not say, or none', () => {
    expect(wishInLetter(LETTER.text, wish('a'))).toEqual([]);
    expect(wishInLetter(LETTER.text, wish('a', null, 'learn the piano'))).toEqual([]);
    expect(wishInLetter(LETTER.text, null)).toEqual([]);
  });

  it('has one plain word for every answer', () => {
    const t = createTranslator('en');

    expect(WISH_ANSWERS.map((answer) => t(answerWord(answer)))).toEqual([
      'Came true',
      'Partly',
      'Not yet',
      'No longer relevant',
    ]);
  });
});
