import type { FutureLetter } from '../../domain/entities/FutureLetter';
import type { MoodColours } from '../../domain/entities/MoodColours';
import { fromStoredLetter, type StoredLetter } from '../persistence/futureLetterMapper';
import { UnreadableExportError } from '../persistence/JournalCodec';
import { fromStoredMoodColours } from '../persistence/moodColoursMapper';

/**
 * The hidden file inside a backup that Vidlun restores from (owner's word,
 * 2026-11-23). A leading dot keeps it out of sight in Files and Finder, so
 * a person opening the backup sees the journal and the voices, nothing else.
 */
export const ENVELOPE_NAME = '.vidlun.json';

const KIND = 'vidlun-backup';
const VERSION = 1;

/**
 * Entry ids the app writes. A recording is filed under its entry's id, so an
 * id that could name a path ("../") is never trusted from a file.
 */
const ENTRY_ID = /^[A-Za-z0-9_-]+$/;

/** One voice the hidden file names: whose it is, and its path relative to the file's folder. */
export interface EnvelopeVoice {
  readonly entryId: string;
  readonly path: string;
}

/** What the hidden file holds: the journal as the codec wrote it, and where each voice is. */
export interface Envelope {
  readonly json: string;
  readonly voices: readonly EnvelopeVoice[];
  /** The letters to one's future self (2026-12-15); empty in a file made before them. */
  readonly letters: readonly FutureLetter[];
  /** Where each letter's voice is, by the letter's id. */
  readonly letterVoices: readonly EnvelopeVoice[];
  /** The person's own mood names and colours (2026-12-28); null in a file without them. */
  readonly moodColours: MoodColours | null;
}

/** The letters as the hidden file carries them, and where each one's voice was put. */
export interface EnvelopeLetters {
  readonly letters: readonly StoredLetter[];
  readonly voices: ReadonlyMap<string, string>;
}

/**
 * The hidden file's text: the codec's journal whole, each voice's path
 * beside it, and the letters and the person's own moods when there are any.
 * They are new keys rather than a new version, so a backup made now still
 * opens in a build that knows nothing of them: it reads the journal and
 * passes the rest by.
 */
export function writeEnvelope(
  json: string,
  voices: ReadonlyMap<string, string>,
  letters?: EnvelopeLetters,
  moodColours?: MoodColours,
): string {
  return JSON.stringify({
    kind: KIND,
    version: VERSION,
    journal: JSON.parse(json) as unknown,
    voices: Object.fromEntries(voices),
    ...(letters === undefined || letters.letters.length === 0
      ? {}
      : { letters: letters.letters, letterVoices: Object.fromEntries(letters.voices) }),
    ...(moodColours === undefined ? {} : { moodColours }),
  });
}

/**
 * The hidden file read back. Null for text that is not one, such as a JSON
 * backup from before 1.10, which the codec reads on its own. A voice whose
 * entry id or path could reach outside the backup is dropped, not followed.
 */
export function readEnvelope(text: string): Envelope | null {
  const parsed = parse(text);

  if (!isRecord(parsed) || parsed['kind'] !== KIND) {
    return null;
  }

  const version = parsed['version'];

  if (typeof version !== 'number' || version > VERSION) {
    throw new UnreadableExportError('the backup was made by a newer version');
  }

  const listedLetters: unknown = parsed['letters'];
  const letters = Array.isArray(listedLetters)
    ? (listedLetters as readonly unknown[]).flatMap((value) => {
        const letter = fromStoredLetter(value);

        return letter === null ? [] : [letter];
      })
    : [];

  return {
    json: JSON.stringify(parsed['journal'] ?? null),
    voices: voicesIn(parsed['voices']),
    letters,
    letterVoices: voicesIn(parsed['letterVoices']),
    moodColours: fromStoredMoodColours(parsed['moodColours']),
  };
}

/** The voices a map names, each one whose id or path could reach outside the backup dropped. */
function voicesIn(value: unknown): readonly EnvelopeVoice[] {
  const listed = isRecord(value) ? Object.entries(value) : [];

  return listed.flatMap(([entryId, path]) =>
    typeof path === 'string' && ENTRY_ID.test(entryId) && staysInside(path) ? [{ entryId, path }] : [],
  );
}

/** A path under the backup's folder: relative, plain, and never climbing out. */
function staysInside(path: string): boolean {
  return (
    path.length > 0 &&
    !path.startsWith('/') &&
    !path.includes('\\') &&
    path.split('/').every((part) => part !== '' && part !== '.' && part !== '..')
  );
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
