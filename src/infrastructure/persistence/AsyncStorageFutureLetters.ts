import type { FutureLetter } from '../../domain/entities/FutureLetter';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import { fromStoredLetter, toStoredLetter } from './futureLetterMapper';
import type { IKeyValueStore } from './IKeyValueStore';

// Renaming a key strands the data behind it; see ENTRY_KEY_PREFIX.
const KEY = 'vidlun.futureLetters';

/**
 * Every letter in one record, beside the journal rather than in it: a letter
 * is not an entry, and nothing that reads entries should find one. A person
 * writes a few a year; the writes take turns, so opening a letter and a
 * restore landing together cannot drop one of them.
 */
export class AsyncStorageFutureLetters implements IFutureLetters {
  private turn: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: IKeyValueStore) {}

  async findAll(): Promise<readonly FutureLetter[]> {
    await this.turn.catch(() => undefined);

    return (await this.read()).sort((a, b) => a.writtenAt.getTime() - b.writtenAt.getTime());
  }

  save(letter: FutureLetter): Promise<void> {
    return this.inTurn(async () => {
      const others = (await this.read()).filter((each) => each.id !== letter.id);

      await this.write([...others, letter]);
    });
  }

  delete(id: string): Promise<void> {
    return this.inTurn(async () => {
      await this.write((await this.read()).filter((each) => each.id !== id));
    });
  }

  private inTurn(work: () => Promise<void>): Promise<void> {
    const mine = this.turn.then(work, work);

    this.turn = mine.catch(() => undefined);

    return mine;
  }

  private async read(): Promise<FutureLetter[]> {
    const raw = await this.store.getItem(KEY);

    if (raw === null) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      return Array.isArray(parsed)
        ? parsed.flatMap((value) => {
            const letter = fromStoredLetter(value);

            return letter === null ? [] : [letter];
          })
        : [];
    } catch {
      // A record nothing can read is nothing to build on; the next save rewrites it.
      return [];
    }
  }

  private async write(letters: readonly FutureLetter[]): Promise<void> {
    if (letters.length === 0) {
      await this.store.removeItem(KEY);

      return;
    }

    await this.store.setItem(KEY, JSON.stringify(letters.map(toStoredLetter)));
  }
}
