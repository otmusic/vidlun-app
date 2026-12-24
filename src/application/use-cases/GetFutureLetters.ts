import { futureLetterState, type FutureLetter } from '../../domain/entities/FutureLetter';
import type { IClock } from '../../domain/ports/IClock';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';

/** The letters as "Me" and home show them. */
export interface LetterShelf {
  /** The letter still sealed: shown only as written, and when it opens (owner's word, 2026-12-15). */
  readonly sealed: FutureLetter | null;
  /** The letter whose day has come, waiting to be opened. */
  readonly due: FutureLetter | null;
  /** The newest letter opened: once there is one, "Me" leads to all of them. */
  readonly opened: FutureLetter | null;
  /** How many letters there are, the sealed one counted, and when the first was written (2026-12-22). */
  readonly count: number;
  readonly since: Date | null;
}

/**
 * Where the letters stand today. There is one letter to be opened at a time,
 * but a restored backup can bring another, so the earliest of each kind is
 * the one shown.
 */
export class GetFutureLetters {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly clock: IClock,
  ) {}

  async execute(): Promise<LetterShelf> {
    const now = this.clock.now();
    const all = await this.letters.findAll();
    const inState = (state: ReturnType<typeof futureLetterState>): FutureLetter[] =>
      all.filter((letter) => futureLetterState(letter, now) === state);
    const byOpening = (a: FutureLetter, b: FutureLetter): number => a.opensOn.getTime() - b.opensOn.getTime();
    const opened = inState('opened').sort(
      (a, b) => (b.openedAt?.getTime() ?? 0) - (a.openedAt?.getTime() ?? 0),
    );

    return {
      sealed: inState('sealed').sort(byOpening)[0] ?? null,
      due: inState('due').sort(byOpening)[0] ?? null,
      opened: opened[0] ?? null,
      count: all.length,
      since: all.reduce<Date | null>(
        (first, letter) => (first === null || letter.writtenAt < first ? letter.writtenAt : first),
        null,
      ),
    };
  }
}
