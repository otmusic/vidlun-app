import type { FutureLetter } from '../../domain/entities/FutureLetter';
import { LetterNotFoundError, LetterStillSealedError } from '../../domain/errors/LetterErrors';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';

/** The letter as it stands now, for whatever is asked about it; a sealed one is asked nothing. */
export async function openedLetter(letters: IFutureLetters, id: string): Promise<FutureLetter> {
  const letter = (await letters.findAll()).find((each) => each.id === id);

  if (letter === undefined) {
    throw new LetterNotFoundError(id);
  }

  if (letter.openedAt === null) {
    throw new LetterStillSealedError(id);
  }

  return letter;
}
