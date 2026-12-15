import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import { topicsOf } from './GetTopicCounts';
import type { Theme } from './GetWeekThemes';
import { moodDays, type DailyMood } from './GetWeekSummary';

/** A month's mood as its page shows it: day by day, the mood given most, and the topic it held most. */
export interface MonthMood {
  /** Midnight on the first of the month. */
  readonly monthStart: Date;
  /** Every day of the month, the first first. */
  readonly days: readonly DailyMood[];
  /** The month's entries, oldest first, for a day chosen on the chart to show. */
  readonly entries: readonly MoodEntry[];
  /**
   * The moods given most often, the highest first: more than one when they
   * are given equally often, and none when no entry gave a mood.
   */
  readonly topMoods: readonly number[];
  /** How many entries gave the most frequent mood. */
  readonly topMoodCount: number;
  /** How many entries gave a mood at all. */
  readonly moodCount: number;
  /** The topic on the most entries, the first alphabetically on a tie; null when no entry had one. */
  readonly topTopic: Theme | null;
}

/**
 * The month's mood under its prose (owner's pick, 2026-12-15, variant A on
 * the Vidlun 1.11 canvas): the week's chart a month long, and beside it the
 * mood given most often and the topic most talked about.
 *
 * The most frequent mood is counted, never averaged: an average of five
 * moods is a mood nobody gave. A tie names every mood in it rather than
 * picking one.
 */
export class GetMonthMood {
  constructor(private readonly repository: IMoodEntryRepository) {}

  async execute(month: Date): Promise<MonthMood> {
    const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const entries = await this.repository.findBetween(monthStart, monthEnd);
    const oldestFirst = [...entries].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const moods = moodCounts(oldestFirst);
    const topMoodCount = Math.max(0, ...moods.values());

    return {
      monthStart,
      days: moodDays(monthStart, daysInMonth, oldestFirst),
      entries: oldestFirst,
      topMoods:
        topMoodCount === 0
          ? []
          : [...moods.entries()]
              .filter(([, count]) => count === topMoodCount)
              .map(([mood]) => mood)
              .sort((a, b) => b - a),
      topMoodCount,
      moodCount: [...moods.values()].reduce((sum, count) => sum + count, 0),
      topTopic: topicsOf(oldestFirst).topics[0] ?? null,
    };
  }
}

function moodCounts(entries: readonly MoodEntry[]): ReadonlyMap<number, number> {
  const counts = new Map<number, number>();

  for (const entry of entries) {
    if (entry.mood !== null) {
      counts.set(entry.mood.value, (counts.get(entry.mood.value) ?? 0) + 1);
    }
  }

  return counts;
}
