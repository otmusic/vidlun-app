import type { NotificationTapHandlers } from '../../domain/ports/INotificationTaps';
import type { NotificationKind } from './NotificationCenter';

/**
 * Every affirmation notification carries this identifier and this data; the
 * identifier is how it is told apart from the reminders when either kind is
 * cancelled, the data how a tap on it is told apart.
 */
export const AFFIRMATION_ID = 'affirmation';
export const OPENS_AFFIRMATION = { opens: 'affirmation' } as const;

/** The same for a sealed letter's morning (2026-12-15). */
export const LETTER_ID = 'letter';
export const OPENS_LETTER = { opens: 'letter' } as const;

/*
 * Reminders scheduled before the affirmation existed carry the phone's own
 * random identifiers, so anything that is not the affirmation counts as a
 * reminder: cancelling the reminders must still clear those.
 */
export function kindOf(identifier: string): NotificationKind {
  if (identifier.startsWith(`${LETTER_ID}-`)) {
    return 'letter';
  }

  // The one repeating rule of 1.9, and the mornings scheduled one by one since.
  return identifier === AFFIRMATION_ID || identifier.startsWith(`${AFFIRMATION_ID}-`)
    ? 'affirmation'
    : 'reminder';
}

/** What a tapped notification opens, by the data it was scheduled with; null for the reminder. */
export function opensOf(data: Record<string, unknown> | undefined): keyof NotificationTapHandlers | null {
  const opens = data?.['opens'];

  if (opens === OPENS_AFFIRMATION.opens) {
    return 'affirmation';
  }

  return opens === OPENS_LETTER.opens ? 'letter' : null;
}
