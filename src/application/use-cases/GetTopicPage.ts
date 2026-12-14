import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import type { Theme } from './GetWeekThemes';
import { startOfWeek } from './GetWeekSummary';

/**
 * How long a step the chart takes, by how long the period is (owner's pick,
 * 2026-12-14, canvas variant A "a step for the period"): a month or less in
 * weeks, up to a year and a half in months, then quarters, and years past
 * that, so the bars always stand in one row.
 */
export type TopicStep = 'week' | 'month' | 'quarter' | 'year';

/** A month or less goes week by week: at most six bars. */
const WEEKS_UP_TO_DAYS = 35;

/** A year and a half goes month by month. */
const MONTHS_UP_TO = 18;

/** Four years go quarter by quarter; anything longer, year by year. */
const QUARTERS_UP_TO = 16;

/** "Often together with" names three topics at most. */
const TOGETHER_SHOWN = 3;

/** "Latest entries" shows two, and a link to the rest. */
const LATEST_SHOWN = 2;

/** One bar of the topic's chart: the entries of one step that carried it. */
export interface TopicBar {
  /** Where the bar begins: its step's first day, or the period's first day if that is later. */
  readonly start: Date;
  readonly entryCount: number;
  /** Today falls in it. */
  readonly current: boolean;
}

/** What one topic's page shows. */
export interface TopicPage {
  readonly tag: string;
  /** The period "Your topics" was counting when the topic was opened: `from` inclusive, `to` exclusive. */
  readonly from: Date;
  readonly to: Date;
  /** The period's entries that carry the topic. */
  readonly entryCount: number;
  /** How long a step each bar is. */
  readonly step: TopicStep;
  /**
   * The period step by step, oldest first, from its first day (or the
   * journal's first day, for "the whole journal") to today at the latest.
   */
  readonly bars: readonly TopicBar[];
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
 * ran over the period, which topics come up in the same entries, and the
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
    const all = await this.repository.findAll();
    const inPeriod = all
      .filter(
        (entry) =>
          entry.contextTags.includes(input.tag) && entry.createdAt >= input.from && entry.createdAt < input.to,
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const now = this.clock.now();
    const firstDay = all.reduce<Date | null>(
      (first, entry) => (first === null || entry.createdAt < first ? entry.createdAt : first),
      null,
    );
    // "The whole journal" starts in 2000; the chart starts where the journal does.
    const start = later(input.from, startOfDay(firstDay ?? now));
    // A period that runs on past today stops at today: no bars for days to come.
    const end = earlier(input.to, addDays(startOfDay(now), 1));
    const step = stepFor(start, end);

    return {
      tag: input.tag,
      from: input.from,
      to: input.to,
      entryCount: inPeriod.length,
      step,
      bars: barsOf(inPeriod, start, end, step, now),
      together: togetherWith(input.tag, inPeriod),
      latest: inPeriod.slice(0, LATEST_SHOWN),
    };
  }
}

/** Exported for the test: which step a period from `start` to `end` (exclusive) is drawn in. */
export function stepFor(start: Date, end: Date): TopicStep {
  if (Math.round((end.getTime() - start.getTime()) / DAY_MS) <= WEEKS_UP_TO_DAYS) {
    return 'week';
  }

  const last = monthIndex(end, -1);
  const first = monthIndex(start, 0);

  if (last - first + 1 <= MONTHS_UP_TO) {
    return 'month';
  }

  return Math.floor(last / 3) - Math.floor(first / 3) + 1 <= QUARTERS_UP_TO ? 'quarter' : 'year';
}

function barsOf(
  entries: readonly MoodEntry[],
  start: Date,
  end: Date,
  step: TopicStep,
  now: Date,
): readonly TopicBar[] {
  const bars: TopicBar[] = [];

  for (let from = start; from < end; ) {
    const next = earlier(nextStepStart(from, step), end);

    bars.push({
      start: from,
      entryCount: entries.filter((entry) => entry.createdAt >= from && entry.createdAt < next).length,
      current: now >= from && now < next,
    });
    from = next;
  }

  return bars;
}

/** The first day of the step after the one `date` falls in. */
function nextStepStart(date: Date, step: TopicStep): Date {
  switch (step) {
    case 'week':
      return addDays(startOfWeek(date), 7);
    case 'month':
      return new Date(date.getFullYear(), date.getMonth() + 1, 1);
    case 'quarter':
      return new Date(date.getFullYear(), date.getMonth() - (date.getMonth() % 3) + 3, 1);
    case 'year':
      return new Date(date.getFullYear() + 1, 0, 1);
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Months since year zero; `nudgeMs` of -1 reads an exclusive end as the moment before it. */
function monthIndex(date: Date, nudgeMs: number): number {
  const moment = new Date(date.getTime() + nudgeMs);

  return moment.getFullYear() * 12 + moment.getMonth();
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function later(a: Date, b: Date): Date {
  return a > b ? a : b;
}

function earlier(a: Date, b: Date): Date {
  return a < b ? a : b;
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
