/**
 * The affirmations dealt as a deck rather than drawn afresh each time
 * (owner's word, 2026-12-08): five out of nineteen at random, with no memory,
 * brought one of the last five back more than four times in five, and the
 * same few kept turning up. Now each round goes through every affirmation
 * once before any comes back, and no card is in two hands running.
 *
 * Keys only, as the kept pick holds them ("uk.3"): the words live with the
 * language, and a key the list no longer has is simply passed over.
 */
export interface AffirmationDeck {
  /** The keys still to come this round, in the order they will be dealt. */
  readonly ahead: readonly string[];
  /** The last hand dealt. */
  readonly hand: readonly string[];
  /**
   * Whether that hand still waits for a pick. Until one is made, the page
   * opens on the same hand, so closing it to look again does not run
   * through the deck.
   */
  readonly open: boolean;
}

export const NEW_DECK: AffirmationDeck = { ahead: [], hand: [], open: false };

/**
 * The deck with a hand of `count` from `listed` (fewer when the list is
 * shorter): the open hand again if it still fits the list, or else the next
 * cards of the round. A round that runs out is shuffled anew, with the cards
 * just seen put last, so the end of one round does not meet the start of
 * the next in the same hand or the one after, as far as the list is long
 * enough to keep them apart.
 */
export function dealHand(
  deck: AffirmationDeck,
  listed: readonly string[],
  count: number,
  random: () => number,
): AffirmationDeck {
  const pool = [...new Set(listed)];
  const size = Math.max(0, Math.min(Math.floor(count), pool.length));

  if (deck.open && fits(deck.hand, pool, size)) {
    return deck;
  }

  const inPool = new Set(pool);
  const hand: string[] = [];
  let ahead = deck.ahead.filter((key) => inPool.has(key));

  while (hand.length < size) {
    if (ahead.length === 0) {
      const seen = new Set([...deck.hand, ...hand]);

      ahead = [
        ...shuffled(
          pool.filter((key) => !seen.has(key)),
          random,
        ),
        ...shuffled(
          pool.filter((key) => seen.has(key)),
          random,
        ),
      ];
    }

    const [next, ...rest] = ahead;

    ahead = rest;

    if (next !== undefined && !hand.includes(next)) {
      hand.push(next);
    }
  }

  return { ahead, hand, open: true };
}

/** The deck once a card of the open hand was picked: the next visit deals anew. */
export function closeHand(deck: AffirmationDeck): AffirmationDeck {
  return deck.open ? { ...deck, open: false } : deck;
}

function fits(hand: readonly string[], pool: readonly string[], size: number): boolean {
  return hand.length === size && new Set(hand).size === size && hand.every((key) => pool.includes(key));
}

/** A Fisher–Yates shuffle on the random source given, which a test can fix. */
function shuffled(keys: readonly string[], random: () => number): readonly string[] {
  const out = [...keys];

  for (let at = out.length - 1; at > 0; at -= 1) {
    const other = Math.min(at, Math.floor(random() * (at + 1)));
    const here = out[at];
    const there = out[other];

    if (here !== undefined && there !== undefined) {
      out[at] = there;
      out[other] = here;
    }
  }

  return out;
}
