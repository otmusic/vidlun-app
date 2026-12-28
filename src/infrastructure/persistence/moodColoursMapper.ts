import { isMoodPalette, tidyMoodName, type MoodColours, type MoodNames } from '../../domain/entities/MoodColours';

/**
 * The person's own moods as the settings and the backup hold them. Null for
 * anything that cannot be read: five moods with a colour missing is no
 * palette. A name that cannot be read, or was never given, is the app's word.
 */
export function fromStoredMoodColours(value: unknown): MoodColours | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const own = record['own'];

  return isMoodPalette(own)
    ? { worn: record['worn'] === 'own' ? 'own' : 'default', own, names: namesIn(record['names']) }
    : null;
}

function namesIn(value: unknown): MoodNames {
  const listed: readonly unknown[] = Array.isArray(value) ? value : [];
  const at = (slot: number): string => {
    const name = listed[slot];

    return typeof name === 'string' ? tidyMoodName(name) : '';
  };

  return [at(0), at(1), at(2), at(3), at(4)];
}
