import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import { MOOD_SCORE_MAX, MOOD_SCORE_MIN } from '../../domain/value-objects/MoodScore';
import { NARRATIVE_FROM_ENTRIES } from './GetMonthSummary';

export interface PastMonth {
  /** Midnight on the first of the month. */
  readonly monthStart: Date;
  readonly entryCount: number;
  /**
   * How many of its entries said each mood, the lowest first: the band under
   * the month's name on the statistics screen (owner's word, 2026-12-14). An
   * entry that never said how the day was counts in none of them.
   */
  readonly moodCounts: readonly number[];
}

/**
 * Every month there is something to read about, newest first (owner's word,
 * 2026-10-06). The home card shows the month just ended for a week; this is
 * where it, and every month before it, stays to be read again. Finished
 * months only, and only those with enough in them for the month's piece to
 * be written at all.
 */
export class GetPastMonths {
  constructor(
    private readonly repository: IMoodEntryRepository,
    private readonly clock: IClock,
  ) {}

  async execute(): Promise<readonly PastMonth[]> {
    const now = this.clock.now();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const byMonth = new Map<number, MoodEntry[]>();

    for (const entry of await this.repository.findAll()) {
      const start = new Date(entry.createdAt.getFullYear(), entry.createdAt.getMonth(), 1).getTime();

      if (start < thisMonth) {
        const month = byMonth.get(start);

        if (month === undefined) {
          byMonth.set(start, [entry]);
        } else {
          month.push(entry);
        }
      }
    }

    return [...byMonth.entries()]
      .filter(([, entries]) => entries.length >= NARRATIVE_FROM_ENTRIES)
      .sort(([earlier], [later]) => later - earlier)
      .map(([start, entries]) => ({
        monthStart: new Date(start),
        entryCount: entries.length,
        moodCounts: moodCountsOf(entries),
      }));
  }
}

function moodCountsOf(entries: readonly MoodEntry[]): readonly number[] {
  return Array.from(
    { length: MOOD_SCORE_MAX - MOOD_SCORE_MIN + 1 },
    (_, at) => entries.filter((entry) => entry.mood?.value === MOOD_SCORE_MIN + at).length,
  );
}
