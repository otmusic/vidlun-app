import type { PastMonth } from '@/application/use-cases/GetPastMonths';
import type { Theme } from '@/application/use-cases/GetWeekThemes';
import type { TranslationKey } from '@/i18n';

/**
 * Which topics section the week shows: the topics themselves with a
 * subscription, the lock over them without one, and the quiet block, a line
 * in place of the chips, when the week has no topics to show. The lock is a
 * promise that there is something behind it, so it stands only over topics
 * that exist; before 2026-10-30 it stood over every week, and whoever paid to
 * open an empty one found the section gone.
 *
 * Until 2026-12-14 a week without topics had no section at all; the owner
 * asked for the block to stay, a quiet week included, so the page keeps its
 * shape and "Your topics" stays one tap away.
 *
 * Its own file rather than a line inside the screen, so the rule can be
 * tested without a renderer.
 */
export function topicsSection(view: {
  readonly hasNarrativeAccess: boolean;
  readonly themes: readonly Theme[];
}): 'open' | 'locked' | 'quiet' {
  if (view.themes.length === 0) {
    return 'quiet';
  }

  return view.hasNarrativeAccess ? 'open' : 'locked';
}

/**
 * The line a quiet block of the week says instead of its rows (owner's word,
 * 2026-12-14): in a week without entries, the mood chart's own line, so the
 * page says it the same way each time; in a week with entries, what the
 * block itself lacks. Only the week being lived says "yet".
 */
export function quietLineKey(
  block: 'topics' | 'emotions',
  view: { readonly entryCount: number; readonly weeksBack: number },
): TranslationKey {
  const now = view.weeksBack === 0;

  if (view.entryCount === 0) {
    return now ? 'stats.quietWeek' : 'stats.quietPast';
  }

  if (block === 'topics') {
    return now ? 'stats.topicsNoneYet' : 'stats.topicsNonePast';
  }

  return now ? 'stats.emotionsNoneYet' : 'stats.emotionsNonePast';
}

/**
 * Which months block the week shows (owner's word, 2026-12-14): the months
 * with a subscription, the lock over them without one, and the line that
 * they are to come before any month has ended. The months are a paid part,
 * as each month's page always was; the lock stands only over months that
 * exist, for the reason the topics' lock does.
 */
export function monthsSection(view: {
  readonly hasNarrativeAccess: boolean;
  readonly months: readonly PastMonth[];
}): 'open' | 'locked' | 'empty' {
  if (view.months.length === 0) {
    return 'empty';
  }

  return view.hasNarrativeAccess ? 'open' : 'locked';
}
