import type { AffirmationDeck } from '../entities/AffirmationDeck';

/** Where the affirmation deck is kept between visits: one record, rewritten with each deal and pick. */
export interface IDealtAffirmations {
  /** The deck as last written, or a new one when nothing readable is there. */
  read(): Promise<AffirmationDeck>;
  write(deck: AffirmationDeck): Promise<void>;
}
