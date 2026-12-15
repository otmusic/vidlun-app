import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { ILetterNotice } from '../../domain/ports/ILetterNotice';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';

/**
 * Deletes a letter with its voice, sealed or opened. A sealed one takes its
 * notification with it: a morning that announces a letter no longer there
 * would be the app talking about something the person threw away.
 */
export class DeleteFutureLetter {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly voices: IRecordingStore,
    private readonly notice: ILetterNotice,
  ) {}

  async execute(id: string): Promise<void> {
    const letter = (await this.letters.findAll()).find((each) => each.id === id);

    await this.letters.delete(id);
    await this.voices.discard(id);

    if (letter !== undefined && letter.openedAt === null) {
      await this.notice.cancel();
    }
  }
}
