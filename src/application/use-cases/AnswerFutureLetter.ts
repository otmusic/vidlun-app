import type { IFutureLetters } from '../../domain/ports/IFutureLetters';

/**
 * Remembers that a journal entry answers an opened letter (owner's pick,
 * 2026-12-17, canvas board LetterReplyB). The entry is saved as any other
 * first; this only ties the two together, so the journal can lead from the
 * reply back to the letter.
 *
 * Silent when the letter is gone, or not opened: the entry stands on its
 * own either way, and a reply is never what fails a save.
 */
export class AnswerFutureLetter {
  constructor(private readonly letters: IFutureLetters) {}

  async execute(letterId: string, entryId: string): Promise<void> {
    const letter = (await this.letters.findAll()).find((each) => each.id === letterId);

    if (letter === undefined || letter.openedAt === null || letter.replyIds.includes(entryId)) {
      return;
    }

    await this.letters.save({ ...letter, replyIds: [...letter.replyIds, entryId] });
  }
}
