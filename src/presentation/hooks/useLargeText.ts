import { useWindowDimensions } from 'react-native';

/**
 * From the largest of the ordinary text sizes up: iOS's "Larger Text" at
 * its last step before the accessibility sizes is 23 against the body's 17,
 * a scale of about 1.35. Rows that put a control beside their words stack it
 * under them from here on, the way the system's own settings do, so a word
 * never breaks off mid-word to make room for a button (owner's screenshots,
 * 2026-12-14).
 */
export const LARGE_TEXT_FROM = 1.3;

/** True while the person's text size leaves no room for side-by-side rows. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= LARGE_TEXT_FROM;
}
