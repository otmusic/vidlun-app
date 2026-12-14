import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import type { Theme } from './GetWeekThemes';
import { startOfWeek } from './GetWeekSummary';

/** "Week by week" shows twelve (owner's pick, 2026-12-14, canvas variant D). */
export const TOPIC_WEEKS = 12;

/** "Often together with" names three topics at most. */
const TOGETHER_SHOWN = 3;

/** "Latest entries" shows two, and a link to the rest. */
const LATEST_SHOWN = 2;

/** One week of the topic's chart: entries that carried it, Monday to Sunday. */
export interface TopicWeek {
  readonly start: Date;
  readonly entryCount: number;
}

/** What one topic's page shows. */
export interface TopicPage {
  readonly tag: string;
  /** The period "Your topics" was counting when the topic was opened: `from` inclusive, `to` exclusive. */
  readonly from: Date;
  readonly to: Date;
  /** The period's entries that carry the topic. */
  readonly entryCount: number;
  /** The last twelve weeks, oldest first, this week last; the period does not narrow them. */
  readonly weeks: readonly TopicWeek[];
  /** The other topics of the same entries, most frequent first. */
  readonly together: readonly Theme[];
  /** The period's newest entries with the topic, newest first. */
  readonly latest: readonly MoodEntry[];
}

export interface GetTopicPageInput {
  readonly tag: string;
  readonly from: Date;
  readonly to: Date;
}

/**
 * One topic's own page, opened from a tile of "Your topics" (owner's pick,
 * 2026-12-14, canvas variants C and D): how many entries carry it, how it
 * ran week by week, which topics come up in the same entries, and the
 * newest of them.
 *
 * Counted per entry, as every topic count is. No mood and no emotion: the
 * owner turned down moods beside topics the same day.
 */
export class GetTopicPage {
  constructor(
    private readonly repository: IMoodEntryRepository,
    private readonly clock: IClock,
  ) {}

  async execute(input: GetTopicPageInput): Promise<TopicPage> {
    const withTopic = (await this.repository.findAll()).filter((entry) => entry.contextTags.includes(input.tag));
    const inPeriod = withTopic
      .filter((entry) => entry.createdAt >= input.from && entry.createdAt < input.to)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return {
      tag: input.tag,
      from: input.from,
      to: input.to,
      entryCount: inPeriod.length,
      weeks: this.weeksOf(withTopic),
      together: togetherWith(input.tag, inPeriod),
      latest: inPeriod.slice(0, LATEST_SHOWN),
    };
  }

  private weeksOf(entries: readonly MoodEntry[]): readonly TopicWeek[] {
    const thisWeek = startOfWeek(this.clock.now());
    const starts = Array.from({ length: TOPIC_WEEKS }, (_unused, index) =>
      addDays(thisWeek, (index - (TOPIC_WEEKS - 1)) * 7),
    );

    return starts.map((start) => {
      const end = addDays(start, 7);

      return {
        start,
        entryCount: entries.filter((entry) => entry.createdAt >= start && entry.createdAt < end).length,
      };
    });
  }
}

function togetherWith(tag: string, entries: readonly MoodEntry[]): readonly Theme[] {
  const counts = new Map<string, number>();

  for (const entry of entries) {
    for (const other of new Set(entry.contextTags)) {
      if (other !== tag) {
        counts.set(other, (counts.get(other) ?? 0) + 1);
      }
    }
  }

  return [...counts.entries()]
    .map(([other, entryCount]) => ({ tag: other, entryCount }))
    .sort((a, b) => b.entryCount - a.entryCount || a.tag.localeCompare(b.tag))
    .slice(0, TOGETHER_SHOWN);
}

function addDays(date: Date, days: number): Date {
  const shifted = new Date(date.getTime());

  shifted.setDate(shifted.getDate() + days);

  return shifted;
}
