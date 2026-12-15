import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';

export interface DailyMood {
  /**
   * The emotion named most often that day, or null on a day with none. The
   * home strip paints the day in this word's own colour — the drawing colours
   * days by what they held, not by how high the number was.
   */
  readonly topEmotionId: string | null;
  readonly date: Date;
  /** Null on a day with no entry — an untracked day is not a bad day. */
  readonly averageMood: number | null;
  readonly entryCount: number;
}

export interface WeekSummary {
  readonly weekStart: Date;
  /** Exclusive. */
  readonly weekEnd: Date;
  readonly days: readonly DailyMood[];
  readonly entryCount: number;
  /** The week's entries, oldest first, for a day chosen on the chart to show. */
  readonly entries: readonly MoodEntry[];
}

/**
 * Free, all of it: the week is days and counts. Its prose went on 2026-10-01
 * (owner's word) — the month says it, with room to see it repeat.
 */
export interface GetWeekSummaryInput {
  /** Any day inside the week of interest. Defaults to today. */
  readonly containing?: Date;
}

const DAYS_IN_WEEK = 7;
const MONDAY = 1;

export class GetWeekSummary {
  constructor(
    private readonly repository: IMoodEntryRepository,
    private readonly clock: IClock,
  ) {}

  async execute(input: GetWeekSummaryInput = {}): Promise<WeekSummary> {
    const weekStart = startOfWeek(input.containing ?? this.clock.now());
    const weekEnd = addDays(weekStart, DAYS_IN_WEEK);
    const entries = await this.repository.findBetween(weekStart, weekEnd);
    const oldestFirst = [...entries].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    return {
      weekStart,
      weekEnd,
      days: moodDays(weekStart, DAYS_IN_WEEK, oldestFirst),
      entryCount: oldestFirst.length,
      entries: oldestFirst,
    };
  }
}

/** Weeks run Monday to Sunday, matching how the insights screen reads. */
export function startOfWeek(date: Date): Date {
  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const daysSinceMonday = (midnight.getDay() - MONDAY + DAYS_IN_WEEK) % DAYS_IN_WEEK;

  return addDays(midnight, -daysSinceMonday);
}

function addDays(date: Date, days: number): Date {
  const shifted = new Date(date.getTime());

  shifted.setDate(shifted.getDate() + days);

  return shifted;
}

/** One row per day from `start`, for `count` days: the week's chart and the month's share it. */
export function moodDays(start: Date, count: number, entries: readonly MoodEntry[]): readonly DailyMood[] {
  return Array.from({ length: count }, (_unused, offset) => {
    const date = addDays(start, offset);
    const nextDate = addDays(start, offset + 1);
    const onThisDay = entries.filter(
      (entry) => entry.createdAt >= date && entry.createdAt < nextDate,
    );

    return {
      date,
      topEmotionId: topEmotion(onThisDay),
      averageMood: averageMood(onThisDay),
      entryCount: onThisDay.length,
    };
  });
}

/** The most-named emotion of the day; the later entry wins a tie, being the
 * fresher word for the day. */
function topEmotion(entries: readonly MoodEntry[]): string | null {
  const counts = new Map<string, number>();

  for (const entry of entries) {
    for (const id of entry.emotionIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  let best: string | null = null;
  let bestCount = 0;

  for (const [id, count] of counts) {
    if (count >= bestCount) {
      best = id;
      bestCount = count;
    }
  }

  return best;
}

/**
 * Over the entries that said how the day was, and null when none of them did.
 * A day whose only entry never mentioned the mood is the same to this chart as
 * a day with no entry: nothing was measured, so nothing is drawn.
 */
function averageMood(entries: readonly MoodEntry[]): number | null {
  const scored = entries.filter((entry) => entry.mood !== null);

  if (scored.length === 0) {
    return null;
  }

  const total = scored.reduce((sum, entry) => sum + (entry.mood?.value ?? 0), 0);

  return Math.round((total / scored.length) * 10) / 10;
}
