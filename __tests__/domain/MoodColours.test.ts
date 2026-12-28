import {
  DEFAULT_MOOD_COLOURS,
  DEFAULT_MOOD_PALETTE,
  isMoodPalette,
  MOOD_COLOURS,
  withMoodColour,
  wornPalette,
  type MoodColours,
} from '@/domain/entities/MoodColours';

const OWN: MoodColours = { worn: 'own', own: ['plum', 'denim', 'lavender', 'sky', 'yellow'] };

describe('the colours the moods wear', () => {
  it("wears the app's own until someone chooses", () => {
    expect(wornPalette(DEFAULT_MOOD_COLOURS)).toEqual(DEFAULT_MOOD_PALETTE);
  });

  it("puts the person's own on with the first colour picked", () => {
    const picked = withMoodColour(DEFAULT_MOOD_COLOURS, 5, 'sky');

    expect(picked.worn).toBe('own');
    expect(wornPalette(picked)).toEqual(['terracotta', 'orange', 'yellow', 'olive', 'sky']);
  });

  it("keeps the person's own while the app's are worn", () => {
    const back: MoodColours = { ...OWN, worn: 'default' };

    expect(wornPalette(back)).toEqual(DEFAULT_MOOD_PALETTE);
    expect(wornPalette({ ...back, worn: 'own' })).toEqual(OWN.own);
  });

  it('trades colours with the mood that had the one picked, so no two share one', () => {
    const traded = withMoodColour(OWN, 1, 'yellow');

    expect(traded.own).toEqual(['yellow', 'denim', 'lavender', 'sky', 'plum']);
  });

  it("starts from the five on screen, so a pick over the app's colours changes one mood", () => {
    const picked = withMoodColour({ ...OWN, worn: 'default' }, 1, 'plum');

    expect(wornPalette(picked)).toEqual(['plum', 'orange', 'yellow', 'olive', 'green']);
  });

  it('changes nothing when a mood is given the colour it wears', () => {
    const back: MoodColours = { ...OWN, worn: 'default' };

    expect(withMoodColour(OWN, 2, 'denim')).toBe(OWN);
    // Nor are the person's own written over by a tap that changes nothing on screen.
    expect(withMoodColour(back, 1, 'terracotta')).toBe(back);
  });

  it('gives no colour to a mood there is not', () => {
    expect(withMoodColour(OWN, 6, 'teal')).toBe(OWN);
    expect(withMoodColour(OWN, 0, 'teal')).toBe(OWN);
  });

  it('offers a dozen colours, each once', () => {
    expect(new Set(MOOD_COLOURS).size).toBe(12);
  });
});

describe('a stored palette', () => {
  it('is five known colours, each different', () => {
    expect(isMoodPalette(['plum', 'denim', 'lavender', 'sky', 'yellow'])).toBe(true);
  });

  it.each([
    ['nothing', undefined],
    ['a word', 'plum'],
    ['four', ['plum', 'denim', 'lavender', 'sky']],
    ['six', ['plum', 'denim', 'lavender', 'sky', 'yellow', 'teal']],
    ['one twice', ['plum', 'plum', 'lavender', 'sky', 'yellow']],
    ['one unknown', ['plum', 'denim', 'lavender', 'sky', 'lime']],
    ['a number among them', ['plum', 'denim', 'lavender', 'sky', 5]],
  ])('is not %s', (_, value) => {
    expect(isMoodPalette(value)).toBe(false);
  });
});
