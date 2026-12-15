import { futureLetterState, type FutureLetter } from '../../domain/entities/FutureLetter';
import { LetterNotFoundError, LetterStillSealedError } from '../../domain/errors/LetterErrors';
import type { IClock } from '../../domain/ports/IClock';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';

export interface OpenedLetter {
  readonly letter: FutureLetter;
  /** Its voice; null for a typed letter, and once keeping recordings was switched off. */
  readonly recordingUri: string | null;
  /** True the first time: the envelope is opened on screen only then. */
  readonly firstTime: boolean;
}

/**
 * Opens a letter whose day has come, and marks when; an opened one opens
 * again as it is. A sealed letter stays sealed whatever asks for it.
 */
export class OpenFutureLetter {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly voices: IRecordingStore,
    private readonly clock: IClock,
  ) {}

  async execute(id: string): Promise<OpenedLetter> {
    const now = this.clock.now();
    const found = (await this.letters.findAll()).find((letter) => letter.id === id);

    if (found === undefined) {
      throw new LetterNotFoundError(id);
    }

    const state = futureLetterState(found, now);

    if (state === 'sealed') {
      throw new LetterStillSealedError(id);
    }

    const letter = state === 'due' ? { ...found, openedAt: now } : found;

    if (state === 'due') {
      await this.letters.save(letter);
    }

    return { letter, recordingUri: await this.voices.find(id), firstTime: state === 'due' };
  }
}
