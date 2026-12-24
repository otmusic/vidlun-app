import type { FutureLetter } from '../../domain/entities/FutureLetter';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';

/**
 * Remembers that an entry answers an opened letter (owner's pick,
 * 2026-12-17, canvas board LetterReplyB). The entry is saved as any other
 * first; the tie is what takes it out of the journal and puts it under its
 * letter in "My letters" (owner's word, 2026-12-22).
 *
 * Silent when the letter is gone, or not opened: the words are then an
 * ordinary entry, and a reply is never what fails a save. Resolves with the
 * letter as it stands now, null when there is none to answer.
 */
export class AnswerFutureLetter {
  constructor(private readonly letters: IFutureLetters) {}

  async execute(letterId: string, entryId: string): Promise<FutureLetter | null> {
    const letter = (await this.letters.findAll()).find((each) => each.id === letterId);

    if (letter === undefined || letter.openedAt === null) {
      return null;
    }

    if (letter.replyIds.includes(entryId)) {
      return letter;
    }

    const answered: FutureLetter = { ...letter, replyIds: [...letter.replyIds, entryId] };

    await this.letters.save(answered);

    return answered;
  }
}
