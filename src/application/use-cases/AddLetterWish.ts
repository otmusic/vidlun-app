import { LETTER_WISH_MAX, type LetterWish } from '../../domain/entities/LetterWish';
import { EmptyLetterWishError } from '../../domain/errors/LetterErrors';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { IIdGenerator } from '../../domain/ports/IIdGenerator';
import { openedLetter } from './openedLetter';

/**
 * A wish the person adds to an opened letter by hand, to be asked about like
 * the found ones. The letter may not have been read yet: without internet
 * this is the one way to a wish, and the reading leaves it where it is.
 */
export class AddLetterWish {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly ids: IIdGenerator,
  ) {}

  async execute(letterId: string, words: string): Promise<LetterWish> {
    const text = words.replace(/\s+/g, ' ').trim().slice(0, LETTER_WISH_MAX);

    if (text.length === 0) {
      throw new EmptyLetterWishError();
    }

    const letter = await openedLetter(this.letters, letterId);
    const wish: LetterWish = { id: this.ids.next(), text, quote: null, answer: null };

    await this.letters.save({ ...letter, wishes: [...letter.wishes, wish] });

    return wish;
  }
}
