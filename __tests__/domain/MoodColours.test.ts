import {
  DEFAULT_MOOD_COLOURS,
  DEFAULT_MOOD_PALETTE,
  hasOwnMoods,
  isMoodPalette,
  MOOD_COLOURS,
  MOOD_NAME_MAX,
  NO_MOOD_NAMES,
  tidyMoodName,
  withMoodColour,
  withMoodName,
  wornNames,
  wornPalette,
  type MoodColours,
} from '@/domain/entities/MoodColours';

const OWN: MoodColours = {
  worn: 'own',
  own: ['plum', 'denim', 'lavender', 'sky', 'yellow'],
  names: ['', 'So-so', '', 'Great', ''],
};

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

  it("goes on top of the person's own, so a pick over the app's colours loses none of them", () => {
    const picked = withMoodColour({ ...OWN, worn: 'default' }, 1, 'teal');

    expect(picked).toEqual({ ...OWN, own: ['teal', 'denim', 'lavender', 'sky', 'yellow'] });
  });

  it("puts the person's own back on when the colour picked is the one they had there", () => {
    expect(withMoodColour({ ...OWN, worn: 'default' }, 1, 'plum')).toEqual(OWN);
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

describe('the names of the moods', () => {
  it("are the app's until someone writes their own", () => {
    expect(wornNames(DEFAULT_MOOD_COLOURS)).toEqual(NO_MOOD_NAMES);
  });

  it("puts the person's own on with the first name written, and leaves the colours", () => {
    const named = withMoodName(DEFAULT_MOOD_COLOURS, 4, 'Great');

    expect(named).toEqual({ worn: 'own', own: DEFAULT_MOOD_PALETTE, names: ['', '', '', 'Great', ''] });
    expect(wornNames(named)).toEqual(['', '', '', 'Great', '']);
  });

  it("are the app's while its moods are worn, and the person's are kept", () => {
    const back: MoodColours = { ...OWN, worn: 'default' };

    expect(wornNames(back)).toEqual(NO_MOOD_NAMES);
    expect(wornNames({ ...back, worn: 'own' })).toEqual(OWN.names);
  });

  it('gives a mood its usual name back when the field is emptied', () => {
    expect(withMoodName(OWN, 4, '   ').names).toEqual(['', 'So-so', '', '', '']);
  });

  it("goes on top of the person's own, so a name written over the app's loses none of them", () => {
    expect(withMoodName({ ...OWN, worn: 'default' }, 5, 'Wow')).toEqual({
      ...OWN,
      names: ['', 'So-so', '', 'Great', 'Wow'],
    });
  });

  it('changes nothing when the name is the one on screen', () => {
    const back: MoodColours = { ...OWN, worn: 'default' };

    expect(withMoodName(OWN, 4, ' Great ')).toBe(OWN);
    expect(withMoodName(back, 4, '')).toBe(back);
  });

  it('names no mood there is not', () => {
    expect(withMoodName(OWN, 6, 'Six')).toBe(OWN);
    expect(withMoodName(OWN, 0, 'None')).toBe(OWN);
  });

  it('are one tidy line that fits under a chart', () => {
    expect(tidyMoodName('  not \n  bad  ')).toBe('not bad');
    expect(tidyMoodName('a'.repeat(40))).toHaveLength(MOOD_NAME_MAX);
    // Cut at a space, the space goes too.
    expect(tidyMoodName('quite a bad day today')).toBe('quite a bad day');
  });
});

describe("moods of the person's own", () => {
  it('are a colour changed or a name written, worn now or not', () => {
    expect(hasOwnMoods(DEFAULT_MOOD_COLOURS)).toBe(false);
    expect(hasOwnMoods({ ...DEFAULT_MOOD_COLOURS, worn: 'own' })).toBe(false);
    expect(hasOwnMoods({ ...OWN, worn: 'default' })).toBe(true);
    expect(hasOwnMoods({ ...DEFAULT_MOOD_COLOURS, names: ['', '', '', 'Great', ''] })).toBe(true);
    expect(hasOwnMoods({ ...DEFAULT_MOOD_COLOURS, own: OWN.own })).toBe(true);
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
