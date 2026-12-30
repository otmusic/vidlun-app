import type { MoodNames } from '@/domain/entities/MoodColours';
import type { OwnWords, TranslationKey } from '@/i18n';

const MOOD_LABELS = ['mood.1', 'mood.2', 'mood.3', 'mood.4', 'mood.5'] as const satisfies readonly TranslationKey[];

/** The word for a point on the scale, "very low" to "great". */
export function moodKey(value: number): TranslationKey {
  return MOOD_LABELS[value - 1] ?? 'mood.3';
}

/**
 * The person's own mood names as the translator takes them. Every screen asks
 * it for a mood's word, so the card, the charts, the entry and the month all
 * say the person's, old entries included.
 */
export function moodWords(names: MoodNames): OwnWords {
  return Object.fromEntries(
    MOOD_LABELS.flatMap((key, at) => {
      const name = names[at];

      return name === undefined || name === '' ? [] : [[key, name]];
    }),
  );
}

/**
 * A name of one word has nowhere to break but in the middle, and the person's
 * own may be longer than any of the app's. It shrinks to its line instead;
 * a name with a space in it wraps as text does.
 */
export function isOneWord(name: string): boolean {
  return !name.includes(' ');
}
