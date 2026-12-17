import type { FutureLetter } from '../../domain/entities/FutureLetter';
import { SAFE_ID } from './moodEntryMapper';

/**
 * A letter as it is written down, in storage and in a backup alike. The day
 * it opens is a calendar day, so a letter never moves across midnight with a
 * time zone; the moments are ISO strings.
 */
export interface StoredLetter {
  readonly id: string;
  readonly writtenAt: string;
  /** YYYY-MM-DD, local. */
  readonly opensOn: string;
  readonly source: FutureLetter['source'];
  readonly text: string;
  readonly durationMs: number | null;
  readonly hasRecording: boolean;
  readonly openedAt: string | null;
  /** Absent in a letter written down before replies (2026-12-17). */
  readonly replyIds?: readonly string[];
}

export function toStoredLetter(letter: FutureLetter): StoredLetter {
  return {
    id: letter.id,
    writtenAt: letter.writtenAt.toISOString(),
    opensOn: dayString(letter.opensOn),
    source: letter.source,
    text: letter.text,
    durationMs: letter.durationMs,
    hasRecording: letter.hasRecording,
    openedAt: letter.openedAt?.toISOString() ?? null,
    replyIds: letter.replyIds,
  };
}

/**
 * A stored letter read back; null for anything that is not one. The id names
 * the letter's voice on disk, so an id that could name a path is refused.
 */
export function fromStoredLetter(value: unknown): FutureLetter | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const raw = value as Partial<Record<keyof StoredLetter, unknown>>;
  const writtenAt = momentOf(raw.writtenAt);
  const opensOn = dayOf(raw.opensOn);
  const openedAt = raw.openedAt === null ? null : momentOf(raw.openedAt);
  const replyIds = repliesOf(raw.replyIds);

  if (
    typeof raw.id !== 'string' ||
    !SAFE_ID.test(raw.id) ||
    writtenAt === null ||
    opensOn === null ||
    (raw.source !== 'voice' && raw.source !== 'text') ||
    typeof raw.text !== 'string' ||
    (raw.durationMs !== null && typeof raw.durationMs !== 'number') ||
    typeof raw.hasRecording !== 'boolean' ||
    (raw.openedAt !== null && openedAt === null) ||
    replyIds === null
  ) {
    return null;
  }

  return {
    id: raw.id,
    writtenAt,
    opensOn,
    source: raw.source,
    text: raw.text,
    durationMs: raw.durationMs,
    hasRecording: raw.hasRecording,
    openedAt,
    replyIds,
  };
}

/** The replies' ids; none for a letter written down before them, null for anything else. */
function repliesOf(value: unknown): readonly string[] | null {
  if (value === undefined) {
    return [];
  }

  return Array.isArray(value) && value.every((id) => typeof id === 'string') ? value : null;
}

function momentOf(value: unknown): Date | null {
  if (typeof value !== 'string') {
    return null;
  }

  const at = new Date(value);

  return Number.isNaN(at.getTime()) ? null : at;
}

function dayOf(value: unknown): Date | null {
  const match = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;

  if (match === null) {
    return null;
  }

  const day = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));

  // A day that does not exist, such as the 31st of June, would roll into the next month.
  return day.getMonth() === Number(match[2]) - 1 && day.getDate() === Number(match[3]) ? day : null;
}

function dayString(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');

  return `${String(day.getFullYear())}-${month}-${date}`;
}
