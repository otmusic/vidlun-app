import type { Locale, Translate } from '@/i18n';
import { countedKey } from '@/i18n/plural';

/** Whole seconds, never none: a kept take that rounds to nothing still ran. */
function secondsOf(ms: number): number {
  return Math.max(1, Math.round(ms / 1000));
}

/** How long a recording runs as a card shows it: "1:42", "0:48". */
export function lengthOnCard(ms: number): string {
  const seconds = secondsOf(ms);

  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * The same length in words, for VoiceOver, which would read "1:42" as a
 * time of day: "1 minute 42 seconds".
 */
export function lengthSpoken(ms: number, locale: Locale, t: Translate): string {
  const seconds = secondsOf(ms);
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const parts: string[] = [];

  if (minutes > 0) {
    parts.push(t(countedKey('feed.minute', minutes, locale), { count: minutes }));
  }

  if (rest > 0) {
    parts.push(t(countedKey('feed.second', rest, locale), { count: rest }));
  }

  return parts.join(' ');
}
