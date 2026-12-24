import { futureLetterState, type FutureLetter } from '../../domain/entities/FutureLetter';
import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';

/**
 * One letter on the thread. A letter not opened yet brings its days and
 * nothing else: neither its words nor how long its voice runs leave the
 * envelope, so no screen can show them by mistake.
 */
export type ThreadLetter =
  | { readonly state: 'sealed' | 'due'; readonly id: string; readonly writtenAt: Date; readonly opensOn: Date }
  | {
      readonly state: 'opened';
      readonly id: string;
      readonly writtenAt: Date;
      readonly letter: FutureLetter;
      /** What was said back to it, oldest first; a reply since deleted is left out. */
      readonly replies: readonly MoodEntry[];
    };

/**
 * Every letter to one's future self with its replies, as «My letters» strings
 * them. All of it reads without a subscription, the replies too since they
 * left the journal (2026-12-22): the lock is on the journal's entries.
 */
export interface LetterThread {
  /** The oldest first, down to the one still sealed. */
  readonly letters: readonly ThreadLetter[];
}

/**
 * The letters as one correspondence with oneself (owner's pick, 2026-12-22,
 * canvas board LetterChainListB): a letter, what was said back to it, the
 * next letter, down to the one that waits.
 */
export class GetLetterThread {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly entries: IMoodEntryRepository,
    private readonly clock: IClock,
  ) {}

  async execute(): Promise<LetterThread> {
    const now = this.clock.now();
    const inOrder = [...(await this.letters.findAll())].sort((a, b) => a.writtenAt.getTime() - b.writtenAt.getTime());

    return {
      letters: await Promise.all(
        inOrder.map(async (letter): Promise<ThreadLetter> => {
          const { id, writtenAt, opensOn } = letter;
          const state = futureLetterState(letter, now);

          return state === 'opened'
            ? { state, id, writtenAt, letter, replies: await this.repliesTo(letter) }
            : { state, id, writtenAt, opensOn };
        }),
      ),
    };
  }

  private async repliesTo(letter: FutureLetter): Promise<readonly MoodEntry[]> {
    const found = await Promise.all(letter.replyIds.map((id) => this.entries.findById(id)));

    return found.filter((entry): entry is MoodEntry => entry !== null);
  }
}
