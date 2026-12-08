import { NEW_DECK, type AffirmationDeck } from '@/domain/entities/AffirmationDeck';
import { AsyncStorageDealtAffirmations } from '@/infrastructure/affirmations/AsyncStorageDealtAffirmations';
import { InMemoryKeyValueStore } from './fakes';

const DECK: AffirmationDeck = { ahead: ['uk.4', 'uk.9'], hand: ['uk.1', 'uk.7', 'uk.12', 'uk.3', 'uk.18'], open: true };

describe('AsyncStorageDealtAffirmations', () => {
  it('has a new deck on a first run', async () => {
    expect(await new AsyncStorageDealtAffirmations(new InMemoryKeyValueStore()).read()).toEqual(NEW_DECK);
  });

  it('reads back what it wrote', async () => {
    const dealt = new AsyncStorageDealtAffirmations(new InMemoryKeyValueStore());

    await dealt.write(DECK);

    expect(await dealt.read()).toEqual(DECK);
  });

  it.each([
    ['not JSON', '{'],
    ['not an object', '"cards"'],
    ['without the cards to come', JSON.stringify({ ...DECK, ahead: undefined })],
    ['with a hand that is not keys', JSON.stringify({ ...DECK, hand: [1, 2] })],
    ['without saying whether the hand is open', JSON.stringify({ ...DECK, open: 'yes' })],
  ])('reads a record %s as a new deck', async (_label, raw) => {
    const store = new InMemoryKeyValueStore();

    await store.setItem('vidlun.affirmationDeck', raw);

    expect(await new AsyncStorageDealtAffirmations(store).read()).toEqual(NEW_DECK);
  });
});
