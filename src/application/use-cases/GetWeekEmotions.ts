import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import { emotionCountsIn, type EmotionCount } from './GetVocabularyGrowth';

export interface GetWeekEmotionsInput {
  readonly weekStart: Date;
  /** Exclusive, matching `GetWeekSummary`. */
  readonly weekEnd: Date;
}

/** The block shows the week's five; the whole list is one tap away, in "Your emotions". */
const MOST_EMOTIONS = 5;

/**
 * The emotions the week's entries held, and on how many entries (owner's
 * word, 2026-12-14). Counted the way "Your emotions" counts them, over the
 * week alone: reading the whole journal to show seven days would make every
 * visit pay for history nobody asked to see.
 */
export class GetWeekEmotions {
  constructor(private readonly repository: IMoodEntryRepository) {}

  async execute(input: GetWeekEmotionsInput): Promise<readonly EmotionCount[]> {
    const entries = await this.repository.findBetween(input.weekStart, input.weekEnd);

    return emotionCountsIn(entries).slice(0, MOST_EMOTIONS);
  }
}
