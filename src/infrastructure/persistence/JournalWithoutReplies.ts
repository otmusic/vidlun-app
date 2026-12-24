import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';

/**
 * The journal as its screens and its statistics read it: every entry but
 * those said or written in answer to a letter to oneself (owner's word,
 * 2026-12-22: "do not add the reply to the journal"). A reply is stored as
 * an entry is, with its voice, and belongs to its letter: it is read in "My
 * letters", and goes when the letter goes.
 *
 * Only what lists entries leaves them out. One asked for by its id is still
 * found, and saving and deleting pass through. What needs every entry there
 * is, a backup above all, is given the store itself.
 */
export class JournalWithoutReplies implements IMoodEntryRepository {
  constructor(
    private readonly entries: IMoodEntryRepository,
    private readonly letters: IFutureLetters,
  ) {}

  save(entry: MoodEntry): Promise<void> {
    return this.entries.save(entry);
  }

  findById(id: string): Promise<MoodEntry | null> {
    return this.entries.findById(id);
  }

  delete(id: string): Promise<void> {
    return this.entries.delete(id);
  }

  async findAll(): Promise<readonly MoodEntry[]> {
    return without(await this.replyIds(), await this.entries.findAll());
  }

  async findBetween(from: Date, to: Date): Promise<readonly MoodEntry[]> {
    return without(await this.replyIds(), await this.entries.findBetween(from, to));
  }

  async findRecent(limit: number): Promise<readonly MoodEntry[]> {
    const replies = await this.replyIds();

    // As many more as could be left out, so the answer is as long as was asked for.
    return without(replies, await this.entries.findRecent(limit + replies.size)).slice(0, limit);
  }

  private async replyIds(): Promise<ReadonlySet<string>> {
    return new Set((await this.letters.findAll()).flatMap((letter) => letter.replyIds));
  }
}

function without(replies: ReadonlySet<string>, entries: readonly MoodEntry[]): readonly MoodEntry[] {
  return replies.size === 0 ? entries : entries.filter((entry) => !replies.has(entry.id));
}
