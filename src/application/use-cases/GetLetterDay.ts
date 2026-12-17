import { entriesOpen, FREE_ENTRIES_OPEN } from '../../domain/entities/Entitlement';
import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import { startOfWeek } from './GetWeekSummary';

const DAYS_IN_WEEK = 7;

/** What the journal holds around the day a letter was written. */
export interface LetterDay {
  /** That day's entries, the morning's first: the day as it went. */
  readonly entries: readonly MoodEntry[];
  /** Every entry of that week, Monday to Sunday and the day's own included, newest first. */
  readonly weekEntryIds: readonly string[];
  /** That week's Monday, at midnight. */
  readonly weekStart: Date;
  /**
   * Which of the day's entries read without a subscription: only those
   * among the journal's newest, as everywhere else (`FREE_ENTRIES_OPEN`).
   */
  readonly openUnpaid: ReadonlySet<string>;
}

/**
 * The journal on the day a letter was written, for the letter's page to
 * show under it (owner's pick, 2026-12-16, canvas variant C "That day in
 * the journal"): the letter itself is read by nothing, so what that time
 * was like comes from the entries around it.
 */
export class GetLetterDay {
  constructor(private readonly entries: IMoodEntryRepository) {}

  async execute(writtenAt: Date): Promise<LetterDay> {
    const day = new Date(writtenAt.getFullYear(), writtenAt.getMonth(), writtenAt.getDate());
    const nextDay = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    const monday = startOfWeek(day);
    const nextMonday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + DAYS_IN_WEEK);
    const [week, newest] = await Promise.all([
      this.entries.findBetween(monday, nextMonday),
      this.entries.findRecent(FREE_ENTRIES_OPEN),
    ]);
    const ofDay = week
      .filter((entry) => entry.createdAt >= day && entry.createdAt < nextDay)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const readable = entriesOpen(newest, false) ?? new Set<string>();

    return {
      entries: ofDay,
      weekEntryIds: [...week]
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .map((entry) => entry.id),
      weekStart: monday,
      openUnpaid: new Set(ofDay.filter((entry) => readable.has(entry.id)).map((entry) => entry.id)),
    };
  }
}
