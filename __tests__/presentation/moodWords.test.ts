import { MOOD_NAME_MAX, NO_MOOD_NAMES, tidyMoodName } from '@/domain/entities/MoodColours';
import { createTranslator } from '@/i18n';
import { isOneWord, moodKey, moodWords } from '@/presentation/components/moodWords';

describe('the words for the moods', () => {
  it("says the person's own name wherever a mood is named, in either language", () => {
    const own = moodWords(['', '', '', 'Great', '']);

    for (const locale of ['en', 'uk'] as const) {
      const t = createTranslator(locale, own);
      const usual = createTranslator(locale);

      expect(t(moodKey(4))).toBe('Great');
      expect([1, 2, 3, 5].map((mood) => t(moodKey(mood)))).toEqual(
        [1, 2, 3, 5].map((mood) => usual(moodKey(mood))),
      );
    }
  });

  it("is the app's for every mood without a name", () => {
    expect(moodWords(NO_MOOD_NAMES)).toEqual({});
  });

  it("keeps the app's own words whole in the field they are written over in", () => {
    for (const locale of ['en', 'uk'] as const) {
      const usual = createTranslator(locale);

      for (const mood of [1, 2, 3, 4, 5]) {
        const word = usual(moodKey(mood));

        expect(word.length).toBeLessThanOrEqual(MOOD_NAME_MAX);
        expect(tidyMoodName(word)).toBe(word);
      }
    }
  });

  it('says a name with braces in it as it was written', () => {
    expect(createTranslator('en', moodWords(['{{n}}', '', '', '', '']))(moodKey(1), { n: 3 })).toBe('{{n}}');
  });

  it('knows a name that has nowhere to break', () => {
    expect(isOneWord('Unbelievable')).toBe(true);
    expect(isOneWord('Very low')).toBe(false);
  });
});
