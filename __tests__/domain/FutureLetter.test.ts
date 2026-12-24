import {
  earliestLetterDay,
  futureLetterState,
  latestLetterDay,
  letterNoticeAt,
  letterOpeningDay,
  startOfLetterDay,
  type FutureLetter,
} from '@/domain/entities/FutureLetter';

function letter(overrides: Partial<FutureLetter> = {}): FutureLetter {
  return {
    id: 'letter-1',
    writtenAt: new Date(2026, 11, 15, 21, 30),
    opensOn: new Date(2027, 11, 15),
    source: 'voice',
    text: 'Hello from December.',
    durationMs: 48_000,
    hasRecording: true,
    openedAt: null,
    replyIds: [],
    wishes: [],
    wishesRead: false,
    ...overrides,
  };
}

describe('a letter to one\'s future self', () => {
  it('stays sealed until the first moment of its day', () => {
    expect(futureLetterState(letter(), new Date(2027, 11, 14, 23, 59))).toBe('sealed');
    expect(futureLetterState(letter(), new Date(2027, 11, 15, 0, 0))).toBe('due');
  });

  it('is opened once it has been, whatever the day', () => {
    const opened = letter({ openedAt: new Date(2027, 11, 15, 10, 0) });

    expect(futureLetterState(opened, new Date(2027, 11, 15, 11, 0))).toBe('opened');
  });

  it('opens on the same date a month, half a year or a year on', () => {
    const now = new Date(2026, 11, 15, 21, 30);

    expect(letterOpeningDay(now, 'month')).toEqual(new Date(2027, 0, 15));
    expect(letterOpeningDay(now, 'halfYear')).toEqual(new Date(2027, 5, 15));
    expect(letterOpeningDay(now, 'year')).toEqual(new Date(2027, 11, 15));
  });

  it('opens on the last day of a shorter month rather than spilling into the next', () => {
    expect(letterOpeningDay(new Date(2027, 0, 31, 9, 0), 'month')).toEqual(new Date(2027, 1, 28));
    expect(letterOpeningDay(new Date(2028, 1, 29, 9, 0), 'year')).toEqual(new Date(2029, 1, 28));
  });

  it('can open from tomorrow to ten years on, never today', () => {
    const now = new Date(2026, 11, 15, 21, 30);

    expect(earliestLetterDay(now)).toEqual(new Date(2026, 11, 16));
    expect(latestLetterDay(now)).toEqual(new Date(2036, 11, 15));
  });

  it("is a day, not a moment, and its notice comes at ten in that day's morning", () => {
    expect(startOfLetterDay(new Date(2027, 11, 15, 18, 45))).toEqual(new Date(2027, 11, 15));
    expect(letterNoticeAt(new Date(2027, 11, 15))).toEqual(new Date(2027, 11, 15, 10, 0));
  });
});
