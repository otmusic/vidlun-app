import { NEW_DECK, type AffirmationDeck } from '../../domain/entities/AffirmationDeck';
import type { IDealtAffirmations } from '../../domain/ports/IDealtAffirmations';
import type { IKeyValueStore } from '../persistence/IKeyValueStore';

// Renaming a key strands the data behind it; see ENTRY_KEY_PREFIX.
const KEY = 'vidlun.affirmationDeck';

/** One record: the keys still to come, the last hand and whether it waits for a pick. */
export class AsyncStorageDealtAffirmations implements IDealtAffirmations {
  constructor(private readonly store: IKeyValueStore) {}

  async read(): Promise<AffirmationDeck> {
    const raw = await this.store.getItem(KEY);

    if (raw === null) {
      return NEW_DECK;
    }

    try {
      return parse(JSON.parse(raw));
    } catch {
      // A damaged record only means a new round.
      return NEW_DECK;
    }
  }

  async write(deck: AffirmationDeck): Promise<void> {
    await this.store.setItem(KEY, JSON.stringify(deck));
  }
}

function parse(value: unknown): AffirmationDeck {
  if (typeof value !== 'object' || value === null) {
    return NEW_DECK;
  }

  const record = value as Record<string, unknown>;
  const ahead = keysOf(record['ahead']);
  const hand = keysOf(record['hand']);
  const open = record['open'];

  return ahead === null || hand === null || typeof open !== 'boolean' ? NEW_DECK : { ahead, hand, open };
}

function keysOf(value: unknown): readonly string[] | null {
  return Array.isArray(value) && value.every((key) => typeof key === 'string') ? value : null;
}
