import type { FutureLetter } from '../entities/FutureLetter';

/** Where letters to one's future self are kept: apart from the journal, so nothing counts them as entries. */
export interface IFutureLetters {
  /** Every letter, sealed, due and opened, oldest first. */
  findAll(): Promise<readonly FutureLetter[]>;
  /** Adds a letter, or replaces the one with its id. */
  save(letter: FutureLetter): Promise<void>;
  /** Silent when there is no such letter. */
  delete(id: string): Promise<void>;
}
