import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { ILetterNotice } from '../../domain/ports/ILetterNotice';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';
import type { DeleteEntry } from './DeleteEntry';

/**
 * Deletes a letter with its voice, sealed or opened. A sealed one takes its
 * notification with it: a morning that announces a letter no longer there
 * would be the app talking about something the person threw away. An opened
 * one takes what was said back to it: a reply is read nowhere but under its
 * letter, and without the letter it would turn up in the journal.
 */
export class DeleteFutureLetter {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly voices: IRecordingStore,
    private readonly notice: ILetterNotice,
    private readonly deleteEntry: Pick<DeleteEntry, 'execute'>,
  ) {}

  async execute(id: string): Promise<void> {
    const letter = (await this.letters.findAll()).find((each) => each.id === id);

    // The replies first: a deletion cut short then leaves the letter, to be deleted again.
    for (const replyId of letter?.replyIds ?? []) {
      await (await this.deleteEntry.execute(replyId)).settle();
    }

    await this.letters.delete(id);
    await this.voices.discard(id);

    if (letter !== undefined && letter.openedAt === null) {
      await this.notice.cancel();
    }
  }
}
