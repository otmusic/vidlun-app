import { closeHand, dealHand, NEW_DECK, type AffirmationDeck } from '@/domain/entities/AffirmationDeck';

/** A random source that walks a fixed list, so a shuffle can be checked. */
function sequence(values: readonly number[]): () => number {
  let at = 0;

  return () => {
    const value = values[at % values.length] ?? 0;

    at += 1;

    return value;
  };
}

/** A seeded generator, so a long run is random-looking and still repeatable. */
function seeded(seed: number): () => number {
  let state = seed;

  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;

    return state / 2147483648;
  };
}

const NINETEEN = Array.from({ length: 19 }, (_none, at) => `uk.${String(at + 1)}`);

/** Deals and picks `rounds` times running, as a person picking every day would. */
function hands(listed: readonly string[], rounds: number, random: () => number): readonly (readonly string[])[] {
  const out: (readonly string[])[] = [];
  let deck: AffirmationDeck = NEW_DECK;

  for (let round = 0; round < rounds; round += 1) {
    deck = dealHand(deck, listed, 5, random);
    out.push(deck.hand);
    deck = closeHand(deck);
  }

  return out;
}

describe('the affirmation deck', () => {
  it('deals five different affirmations from the list', () => {
    const deck = dealHand(NEW_DECK, NINETEEN, 5, Math.random);

    expect(deck.hand).toHaveLength(5);
    expect(new Set(deck.hand).size).toBe(5);
    expect(deck.hand.every((key) => NINETEEN.includes(key))).toBe(true);
    expect(deck.open).toBe(true);
  });

  it('shows every affirmation once before any comes back', () => {
    const dealt = hands(NINETEEN, 3, seeded(7)).flat();

    expect(dealt).toHaveLength(15);
    expect(new Set(dealt).size).toBe(15);
  });

  it('never puts a card in two hands running, across many rounds', () => {
    const run = hands(NINETEEN, 200, seeded(42));

    for (let at = 1; at < run.length; at += 1) {
      const before = new Set(run[at - 1]);

      expect(run[at]?.filter((key) => before.has(key))).toEqual([]);
    }
  });

  it('shows each affirmation about as often as any other over a long run', () => {
    const counts = new Map<string, number>();

    for (const key of hands(NINETEEN, 190, seeded(3)).flat()) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    // 950 cards over 19 affirmations is 50 each; a round's seam moves a card or two.
    for (const key of NINETEEN) {
      expect(counts.get(key)).toBeGreaterThanOrEqual(47);
      expect(counts.get(key)).toBeLessThanOrEqual(53);
    }
  });

  it('opens on the same hand until one of it is picked', () => {
    const first = dealHand(NEW_DECK, NINETEEN, 5, Math.random);

    expect(dealHand(first, NINETEEN, 5, Math.random)).toBe(first);
    expect(dealHand(closeHand(first), NINETEEN, 5, Math.random).hand).not.toEqual(first.hand);
  });

  it('leaves a closed deck as it is when closed again', () => {
    const closed = closeHand(dealHand(NEW_DECK, NINETEEN, 5, Math.random));

    expect(closeHand(closed)).toBe(closed);
  });

  it('deals a new hand when the open one no longer fits the list, as after a change of language', () => {
    const english = Array.from({ length: 33 }, (_none, at) => `en.${String(at + 1)}`);
    const deck = dealHand(dealHand(NEW_DECK, NINETEEN, 5, Math.random), english, 5, Math.random);

    expect(deck.hand.every((key) => english.includes(key))).toBe(true);
    expect(deck.ahead.every((key) => english.includes(key))).toBe(true);
  });

  it('passes over a key the list no longer has', () => {
    const deck: AffirmationDeck = { ahead: ['uk.40', 'uk.2', 'uk.3', 'uk.4', 'uk.5', 'uk.6', 'uk.7'], hand: [], open: false };

    expect(dealHand(deck, NINETEEN, 5, Math.random).hand).toEqual(['uk.2', 'uk.3', 'uk.4', 'uk.5', 'uk.6']);
  });

  it('starts a new round with the cards just seen put last', () => {
    // Two left this round; the last hand and those two go to the back of the next.
    const deck: AffirmationDeck = {
      ahead: ['a', 'b'],
      hand: ['c', 'd', 'e', 'f', 'g'],
      open: false,
    };
    const listed = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
    const next = dealHand(deck, listed, 5, sequence([0.99]));

    expect(next.hand.slice(0, 2)).toEqual(['a', 'b']);
    expect(next.hand.slice(2).every((key) => ['h', 'i', 'j', 'k', 'l'].includes(key))).toBe(true);
    expect(next.ahead.slice(-7).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  });

  it('deals every affirmation there is when the list is shorter than the hand', () => {
    expect([...dealHand(NEW_DECK, ['a', 'b'], 5, Math.random).hand].sort()).toEqual(['a', 'b']);
  });

  it('counts a word listed twice once', () => {
    expect([...dealHand(NEW_DECK, ['a', 'a', 'b'], 5, Math.random).hand].sort()).toEqual(['a', 'b']);
  });

  it('deals nothing from an empty list', () => {
    expect(dealHand(NEW_DECK, [], 5, Math.random).hand).toEqual([]);
  });

  it('copes with a random source that reaches one', () => {
    expect(new Set(dealHand(NEW_DECK, NINETEEN, 5, () => 1).hand).size).toBe(5);
  });
});
