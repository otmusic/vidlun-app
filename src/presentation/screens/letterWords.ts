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

/** The month a day falls in, with its year, as "since" takes it: "December 2025". */
export function letterMonth(day: Date, locale: Locale): string {
  // Ukrainian puts the month after "since" in the form it has beside a day, so it is taken from there.
  return locale === 'uk'
    ? letterDay(day, locale).replace(/^\d+\s+/, '')
    : day.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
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
export function letterDeleteBody(letter: Pick<FutureLetter, 'hasRecording' | 'replyIds'>, t: Translate): string {
  const letterGone = t(letter.hasRecording ? 'letter.deleteBody' : 'letter.deleteBodyWords');

  if (letter.replyIds.length === 0) {
    return letterGone;
  }

  return `${letterGone} ${t(letter.replyIds.length === 1 ? 'letter.deleteReply' : 'letter.deleteReplies')}`;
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

/** How much of a letter or a reply "My letters" quotes: two or three lines of a card. */
const QUOTED = 90;

/**
 * The first words of a letter or a reply, in quotation marks: whole when it
 * is short, and cut at a word with an ellipsis when it is not, so the closing
 * mark is always there. Null when there are none: a letter whose voice could
 * not be made out has only its voice.
 */
export function quoted(text: string, t: Translate): string | null {
  const line = text.replace(/\s+/g, ' ').trim();

  if (line.length === 0) {
    return null;
  }

  if (line.length <= QUOTED) {
    return t('letter.quote', { words: line });
  }

  const space = line.lastIndexOf(' ', QUOTED);
  const cut = line.slice(0, space > 0 ? space : QUOTED).replace(/[\s.,;:!?\u2026\u2013\u2014-]+$/, '');

  return t('letter.quote', { words: `${cut}\u2026` });
}

/**
 * An opened letter's line on the thread, beside the mark that says how it was
 * written: "0:48 · opened December 15, 2027", or "Opened December 15, 2027"
 * for a typed one, which has no length to begin with.
 */
export function openedMeta(letter: FutureLetter, locale: Locale, t: Translate): string {
  const length = letter.durationMs === null ? null : lengthOnCard(letter.durationMs);

  if (letter.openedAt === null) {
    return length ?? '';
  }

  const date = letterDay(letter.openedAt, locale);

  return length === null ? t('letter.openedOn', { date }) : `${length} · ${t('letter.metaOpened', { date })}`;
}

/** "3 letters since December 2025", under "My letters" in "Me". */
export function lettersSince(count: number, since: Date, locale: Locale, t: Translate): string {
  return t('letter.mineSince', {
    letters: t(countedKey('letter.count', count, locale), { count }),
    since: letterMonth(since, locale),
  });
}
