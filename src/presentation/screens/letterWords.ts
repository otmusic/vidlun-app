import type { FutureLetter, LetterDelay } from '@/domain/entities/FutureLetter';
import type { Locale, Translate, TranslationKey } from '@/i18n';
import { countedKey } from '@/i18n/plural';

import { lengthOnCard } from '../components/recordingLength';

/**
 * A letter's day with its year, always: "December 15, 2027".
 * The year is added by hand in Ukrainian, as the backup's day is, since the
 * phone's own form ends in an abbreviation and a stop.
 */
export function letterDay(day: Date, locale: Locale): string {
  if (locale === 'uk') {
    return `${day.toLocaleDateString(locale, { day: 'numeric', month: 'long' })} ${String(day.getFullYear())}`;
  }

  return day.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The question under the recording's clock and over the text, by how far ahead the letter goes. */
export function letterQuestionKey(delay: LetterDelay | null): TranslationKey {
  switch (delay) {
    case 'month':
      return 'letter.questionMonth';
    case 'halfYear':
      return 'letter.questionHalfYear';
    case 'year':
      return 'letter.questionYear';
    case null:
      return 'letter.questionDay';
  }
}

/**
 * What deleting a letter takes away. A letter without a kept voice, typed or
 * spoken while keeping recordings was off, is only its words, and a line
 * about its voice would describe something that is not there (owner's word,
 * 2026-12-17).
 */
export function letterDeleteBodyKey(letter: Pick<FutureLetter, 'hasRecording'>): TranslationKey {
  return letter.hasRecording ? 'letter.deleteBody' : 'letter.deleteBodyWords';
}

/**
 * How long ago a letter was written, as the home card and the letter's page
 * say it: "a year ago", "six months ago", "3 months ago", "12 days ago".
 * Whole years past a year, the months dropped: a letter is read as from
 * about then, not to the day.
 */
export function writtenAgo(writtenAt: Date, today: Date, locale: Locale, t: Translate): string {
  const months =
    (today.getFullYear() - writtenAt.getFullYear()) * 12 +
    today.getMonth() -
    writtenAt.getMonth() -
    (today.getDate() < writtenAt.getDate() ? 1 : 0);

  if (months >= 12) {
    const years = Math.floor(months / 12);

    return t(countedKey('letter.agoYear', years, locale), { count: years });
  }

  if (months === 6) {
    return t('letter.agoHalfYear');
  }

  if (months >= 1) {
    return t(countedKey('letter.agoMonth', months, locale), { count: months });
  }

  const startOf = (at: Date): number => new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  const days = Math.max(1, Math.round((startOf(today) - startOf(writtenAt)) / 86_400_000));

  return t(countedKey('letter.agoDay', days, locale), { count: days });
}

/** What the letter's morning notification says: whose it is, and from when. */
export function letterNoticeText(
  writtenAt: Date,
  locale: Locale,
  t: Translate,
): { readonly title: string; readonly body: string } {
  return { title: t('letter.notifyTitle'), body: t('letter.notifyBody', { date: letterDay(writtenAt, locale) }) };
}

/** A due letter's line: "Written a year ago · 0:48", when, and how long when it was spoken. */
export function letterMeta(letter: FutureLetter, today: Date, locale: Locale, t: Translate): string {
  const when = t('letter.writtenAgo', { ago: writtenAgo(letter.writtenAt, today, locale, t) });

  return letter.durationMs === null ? when : `${when} · ${lengthOnCard(letter.durationMs)}`;
}
