/**
 * A letter to one's future self (owner's word, 2026-12-15): spoken or typed
 * now, sealed until a day the person picks, then opened once. It is not a
 * journal entry: it has no mood, no feelings and no reading, it is counted
 * in no statistics, and until its day neither its words nor its voice are
 * shown anywhere.
 */
export interface FutureLetter {
  readonly id: string;
  readonly writtenAt: Date;
  /** Local midnight of the day it opens. */
  readonly opensOn: Date;
  readonly source: 'voice' | 'text';
  /** What was said or typed, as recognised on the phone. */
  readonly text: string;
  /** How long the take ran; null for a typed letter. */
  readonly durationMs: number | null;
  /**
   * Whether its voice is kept. A spoken letter written while keeping
   * recordings is switched off keeps only its words, as an entry would.
   */
  readonly hasRecording: boolean;
  readonly openedAt: Date | null;
  /**
   * The journal entries said or written in answer to it once it was opened
   * (owner's pick, 2026-12-17), oldest first. Each is an ordinary entry; the
   * letter only remembers which, for the journal's way back to it.
   */
  readonly replyIds: readonly string[];
}

/**
 * Sealed until its day, then waiting to be opened, then opened. A letter
 * whose day has come is never shown as sealed again, even if the clock is
 * turned back.
 */
export type FutureLetterState = 'sealed' | 'due' | 'opened';

export function futureLetterState(letter: FutureLetter, now: Date): FutureLetterState {
  if (letter.openedAt !== null) {
    return 'opened';
  }

  return now.getTime() < letter.opensOn.getTime() ? 'sealed' : 'due';
}

/** The ready-made choices of «When to open?»; a day of one's own is the fourth. */
export type LetterDelay = 'month' | 'halfYear' | 'year';

const MONTHS_FOR: Readonly<Record<LetterDelay, number>> = { month: 1, halfYear: 6, year: 12 };

/**
 * The same date so many months on, in local time. A day the target month
 * does not have falls back to its last day, so 31 August plus six months is
 * the last day of February rather than a day in March.
 */
export function letterOpeningDay(now: Date, delay: LetterDelay): Date {
  const months = MONTHS_FOR[delay];
  const firstOfTarget = new Date(now.getFullYear(), now.getMonth() + months, 1);
  const daysInTarget = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth() + 1, 0).getDate();

  return new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth(), Math.min(now.getDate(), daysInTarget));
}

/** Local midnight of the day a moment falls on. */
export function startOfLetterDay(at: Date): Date {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate());
}

/** The earliest day a letter may open: tomorrow, so it is never opened the day it was written. */
export function earliestLetterDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
}

/** The latest day the calendar offers, ten years on. */
export const LETTER_MAX_YEARS = 10;

export function latestLetterDay(now: Date): Date {
  return new Date(now.getFullYear() + LETTER_MAX_YEARS, now.getMonth(), now.getDate());
}

/** The morning a letter's notification comes, as the affirmation's does (owner's word, 2026-11-06). */
const NOTICE_AT = { hour: 10, minute: 0 } as const;

export function letterNoticeAt(opensOn: Date): Date {
  return new Date(opensOn.getFullYear(), opensOn.getMonth(), opensOn.getDate(), NOTICE_AT.hour, NOTICE_AT.minute);
}
