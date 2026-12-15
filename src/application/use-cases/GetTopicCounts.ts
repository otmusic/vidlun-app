import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import type { Theme } from './GetWeekThemes';

/** Far enough back to hold any journal; the period sheet's "whole journal" starts here too. */
const JOURNAL_START = new Date(2000, 0, 1);

/** The topics of a period and the period itself, as "Your topics" shows them. */
export interface TopicCounts {
  /** Inclusive. */
  readonly from: Date;
  /** Exclusive. */
  readonly to: Date;
  /** Every topic on the period's entries, the most frequent first. */
  readonly topics: readonly Theme[];
  /** The period's entries that carry at least one topic. */
  readonly entryCount: number;
}

export interface GetTopicCountsInput {
  /** Inclusive. Defaults to the start of the whole journal. */
  readonly from?: Date;
  /** Exclusive. Defaults to tomorrow, so today's entries are counted. */
  readonly to?: Date;
}

/**
 * "Your topics": which topics the person's entries held in a period, and how
 * often, behind the week's topics block (owner's word, 2026-12-14).
 *
 * It began as the whole journal's five most frequent; the same evening the
 * owner asked for it to work as "Your emotions" does, a period to pick and
 * every topic in it. It opens on the whole journal, because that is what
 * the topics were asked for first.
 *
 * Counted as the week counts them, per entry rather than per mention, and
 * with no floor: over a period the list is the answer even when a topic
 * came up once.
 */
export class GetTopicCounts {
  constructor(
    private readonly repository: IMoodEntryRepository,
    private readonly clock: IClock,
  ) {}

  async execute(input: GetTopicCountsInput = {}): Promise<TopicCounts> {
    const to = input.to ?? startOfDay(addDays(this.clock.now(), 1));
    const from = input.from ?? JOURNAL_START;
    const entries = await this.repository.findAll();
    const inPeriod = entries.filter((entry) => entry.createdAt >= from && entry.createdAt < to);

    return { from, to, ...topicsOf(inPeriod) };
  }
}

/**
 * The topics on some entries, the most frequent first, counted per entry
 * rather than per mention; and how many of the entries carry one at all.
 */
export function topicsOf(entries: readonly MoodEntry[]): Pick<TopicCounts, 'topics' | 'entryCount'> {
  const counts = new Map<string, number>();
  let entryCount = 0;

  for (const entry of entries) {
    if (entry.contextTags.length === 0) {
      continue;
    }

    entryCount += 1;

    for (const tag of new Set(entry.contextTags)) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  const topics = [...counts.entries()]
    .map(([tag, count]) => ({ tag, entryCount: count }))
    // Ties break alphabetically, so the page reads the same twice.
    .sort((a, b) => b.entryCount - a.entryCount || a.tag.localeCompare(b.tag));

  return { topics, entryCount };
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const shifted = new Date(date.getTime());

  shifted.setDate(shifted.getDate() + days);

  return shifted;
}
