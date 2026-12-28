/**
 * What the app got lately that is worth pointing out to someone who already
 * had it (owner's word, 2026-12-23): a red dot on the tab where it lives, and
 * the thing itself lit on the first visit there.
 */
export type NewFeature = 'futureLetter' | 'moodColours';

/**
 * Everything pointed out now. A new thing is added here with its tab in
 * `featureNews.ts`, and an old one taken off once it is news to nobody.
 */
export const NEW_FEATURES: readonly NewFeature[] = ['futureLetter', 'moodColours'];

/**
 * What is still to be pointed out: not shown before, and not in use already.
 * Calling something new to a person who has it in their hands makes the dot
 * mean nothing the next time.
 */
export function unseenFeatures(
  seen: readonly NewFeature[],
  inUse: readonly NewFeature[],
): readonly NewFeature[] {
  return NEW_FEATURES.filter((feature) => !seen.includes(feature) && !inUse.includes(feature));
}
