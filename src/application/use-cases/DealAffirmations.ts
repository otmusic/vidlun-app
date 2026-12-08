import { closeHand, dealHand, NEW_DECK, type AffirmationDeck } from '../../domain/entities/AffirmationDeck';
import type { IDealtAffirmations } from '../../domain/ports/IDealtAffirmations';

/**
 * Deals the hand the affirmation is picked from, off a deck kept between
 * visits (owner's word, 2026-12-08), so none comes back before every one has
 * been shown. The random source is injected, as the clock is, so a deal can
 * be checked.
 */
export class DealAffirmations {
  constructor(
    private readonly store: IDealtAffirmations,
    private readonly random: () => number,
  ) {}

  /** The keys to show, from the language's list; the open hand again until one is picked. */
  async deal(listed: readonly string[], count: number): Promise<readonly string[]> {
    const deck = await this.read();
    const next = dealHand(deck, listed, count, this.random);

    if (next !== deck) {
      await this.store.write(next);
    }

    return next.hand;
  }

  /** Told when one of the hand was picked, so the next visit deals a new one. */
  async picked(): Promise<void> {
    const deck = await this.read();
    const next = closeHand(deck);

    if (next !== deck) {
      await this.store.write(next);
    }
  }

  // An unreadable deck only means a new round.
  private read(): Promise<AffirmationDeck> {
    return this.store.read().catch(() => NEW_DECK);
  }
}
