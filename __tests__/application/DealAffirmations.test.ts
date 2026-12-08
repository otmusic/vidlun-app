import { DealAffirmations } from '@/application/use-cases/DealAffirmations';
import { NEW_DECK, type AffirmationDeck } from '@/domain/entities/AffirmationDeck';
import type { IDealtAffirmations } from '@/domain/ports/IDealtAffirmations';

class InMemoryDealtAffirmations implements IDealtAffirmations {
  deck: AffirmationDeck = NEW_DECK;
  writes = 0;
  failing = false;

  read(): Promise<AffirmationDeck> {
    return this.failing ? Promise.reject(new Error('unreadable')) : Promise.resolve(this.deck);
  }

  write(deck: AffirmationDeck): Promise<void> {
    this.deck = deck;
    this.writes += 1;

    return Promise.resolve();
  }
}

const LISTED = Array.from({ length: 19 }, (_none, at) => `uk.${String(at + 1)}`);

describe('DealAffirmations', () => {
  it('deals five and keeps the deck for the next visit', async () => {
    const store = new InMemoryDealtAffirmations();
    const hand = await new DealAffirmations(store, Math.random).deal(LISTED, 5);

    expect(hand).toHaveLength(5);
    expect(store.deck.hand).toEqual(hand);
    expect(store.deck.open).toBe(true);
  });

  it('opens on the same five until one is picked, without writing again', async () => {
    const store = new InMemoryDealtAffirmations();
    const deal = new DealAffirmations(store, Math.random);
    const first = await deal.deal(LISTED, 5);

    expect(await deal.deal(LISTED, 5)).toEqual(first);
    expect(store.writes).toBe(1);
  });

  it('deals five not seen before once one is picked', async () => {
    const store = new InMemoryDealtAffirmations();
    const deal = new DealAffirmations(store, Math.random);
    const first = await deal.deal(LISTED, 5);

    await deal.picked();

    const second = await deal.deal(LISTED, 5);

    expect(second.filter((key) => first.includes(key))).toEqual([]);
  });

  it('writes nothing for a pick when no hand was open', async () => {
    const store = new InMemoryDealtAffirmations();

    await new DealAffirmations(store, Math.random).picked();

    expect(store.writes).toBe(0);
  });

  it('starts a new round when the deck cannot be read', async () => {
    const store = new InMemoryDealtAffirmations();

    store.failing = true;

    expect(await new DealAffirmations(store, Math.random).deal(LISTED, 5)).toHaveLength(5);
  });
});
