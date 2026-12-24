import type { LetterWish } from '../../domain/entities/LetterWish';
import { LetterWishNotFoundError } from '../../domain/errors/LetterErrors';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import { openedLetter } from './openedLetter';

/**
 * What became of one wish, or that it is not one to ask about. Written at
 * every answer, so leaving halfway loses nothing. It stays with the letter:
 * no statistics read it (owner's pick, 2026-12-22).
 */
export class AnswerLetterWish {
  constructor(private readonly letters: IFutureLetters) {}

  async execute(letterId: string, wishId: string, answer: NonNullable<LetterWish['answer']>): Promise<void> {
    const letter = await openedLetter(this.letters, letterId);

    if (!letter.wishes.some((wish) => wish.id === wishId)) {
      throw new LetterWishNotFoundError(wishId);
    }

    await this.letters.save({
      ...letter,
      wishes: letter.wishes.map((wish) => (wish.id === wishId ? { ...wish, answer } : wish)),
    });
  }
}
