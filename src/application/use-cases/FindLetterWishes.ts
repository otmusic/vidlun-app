import { LETTER_WISHES_MAX, quotedIn, type LetterWish } from '../../domain/entities/LetterWish';
import { AnalysisRefusedError } from '../../domain/errors/AnalysisErrors';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { IIdGenerator } from '../../domain/ports/IIdGenerator';
import type { FoundWish, IWishFinder } from '../../domain/ports/IWishFinder';
import { openedLetter } from './openedLetter';

/**
 * Reads an opened letter for what the person wished for in it (owner's pick,
 * 2026-12-22), so the list is there as the letter is. Free for everyone, and
 * once per letter: what was found is written into the letter, so coming back
 * to it asks nobody again.
 *
 * A wish the letter does not say is dropped rather than asked about. "You
 * wished for this a year ago" about something never said would cost the
 * trust in every other question.
 */
export class FindLetterWishes {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly finder: IWishFinder,
    private readonly ids: IIdGenerator,
  ) {}

  async execute(letterId: string): Promise<readonly LetterWish[]> {
    const letter = await openedLetter(this.letters, letterId);

    if (letter.wishesRead) {
      return letter.wishes;
    }

    // A letter nothing was made out of has only its voice, and nothing to read.
    const found = letter.text.trim().length === 0 ? [] : await this.read(letter.text);
    const seen = new Set<string>();
    const inLetter = found
      .flatMap((each): readonly LetterWish[] => {
        const text = each.text.replace(/\s+/g, ' ').trim();
        const quote = quotedIn(letter.text, each.quote);
        const key = text.toLowerCase();

        if (text.length === 0 || quote === null || seen.has(key)) {
          return [];
        }

        seen.add(key);

        return [{ id: this.ids.next(), text, quote, answer: null }];
      })
      .slice(0, LETTER_WISHES_MAX);

    // Read again: a reply may have been tied to it meanwhile, a wish added by hand, or the letter deleted.
    const now = await openedLetter(this.letters, letterId);
    const byHand = new Set(now.wishes.map((wish) => wish.text.toLowerCase()));
    const wishes = [...inLetter.filter((wish) => !byHand.has(wish.text.toLowerCase())), ...now.wishes];

    await this.letters.save({ ...now, wishes, wishesRead: true });

    return wishes;
  }

  /** A letter the model declines to read is one it has nothing to ask about; asking again would not change it. */
  private async read(text: string): Promise<readonly FoundWish[]> {
    try {
      return await this.finder.find(text);
    } catch (error) {
      if (error instanceof AnalysisRefusedError) {
        return [];
      }

      throw error;
    }
  }
}
