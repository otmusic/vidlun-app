import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';

export interface Theme {
  /** The tag as the analyzer wrote it, in the speaker's own language. */
  readonly tag: string;
  /** Entries it was named in, not times it was said. */
  readonly entryCount: number;
}

export interface GetWeekThemesInput {
  readonly weekStart: Date;
  /** Exclusive, matching `GetWeekSummary`. */
  readonly weekEnd: Date;
}

/**
 * What the week was about, counted rather than interpreted: every topic its
 * entries carry, the most frequent first.
 *
 * It used to keep the three most frequent of those named in two entries or
 * more, so a week of one-off topics showed none; the owner asked for all of
 * them (2026-12-16), as "Your topics" lists them.
 *
 * Free, unlike the narrative: §M5 puts only the AI prose behind the paywall,
 * and a count of the person's own words is not something to sell back to them.
 */
export class GetWeekThemes {
  constructor(private readonly repository: IMoodEntryRepository) {}

  async execute(input: GetWeekThemesInput): Promise<readonly Theme[]> {
    const entries = await this.repository.findBetween(input.weekStart, input.weekEnd);
    const counts = new Map<string, number>();

    for (const entry of entries) {
      /*
       * Per entry, not per mention. Someone who said "work" three times in one
       * sentence had one day about work, and counting the repetitions would
       * make an emphatic entry look like a week.
       */
      for (const tag of new Set(entry.contextTags)) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }

    return [...counts.entries()]
      .map(([tag, entryCount]) => ({ tag, entryCount }))
      /*
       * Ties break alphabetically rather than by insertion, so the same week
       * renders the same way twice. A list that reorders itself between visits
       * reads as data changing when nothing has.
       */
      .sort((a, b) => b.entryCount - a.entryCount || a.tag.localeCompare(b.tag));
  }
}
