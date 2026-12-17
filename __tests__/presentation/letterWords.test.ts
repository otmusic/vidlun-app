import { createTranslator } from '@/i18n';
import {
  letterDay,
  letterDeleteBodyKey,
  letterMeta,
  letterQuestionKey,
  writtenAgo,
} from '@/presentation/screens/letterWords';

const uk = createTranslator('uk');
const en = createTranslator('en');
const TODAY = new Date(2027, 11, 15, 10, 5);

describe("the words around a letter to one's future self", () => {
  it('says a year ago for a letter written a year back to the day', () => {
    expect(writtenAgo(new Date(2026, 11, 15, 21, 30), TODAY, 'en', en)).toBe('a year ago');
    expect(writtenAgo(new Date(2026, 11, 15, 21, 30), TODAY, 'uk', uk)).toBe(uk('letter.agoYearOne'));
  });

  it('counts whole years past a year, the months dropped', () => {
    expect(writtenAgo(new Date(2024, 9, 1), TODAY, 'en', en)).toBe('3 years ago');
  });

  it('says six months ago for half a year, and counts the months under a year', () => {
    expect(writtenAgo(new Date(2027, 5, 15), TODAY, 'en', en)).toBe('six months ago');
    expect(writtenAgo(new Date(2027, 8, 20), TODAY, 'en', en)).toBe('2 months ago');
    expect(writtenAgo(new Date(2027, 10, 15), TODAY, 'en', en)).toBe('a month ago');
  });

  it('counts the days of a letter that opened within the month', () => {
    expect(writtenAgo(new Date(2027, 11, 3, 23, 0), TODAY, 'en', en)).toBe('12 days ago');
    expect(writtenAgo(new Date(2027, 11, 14, 23, 0), TODAY, 'en', en)).toBe('1 day ago');
  });

  it('gives the day a letter opens with its year in either language', () => {
    expect(letterDay(new Date(2027, 11, 15), 'en')).toBe('December 15, 2027');
    expect(letterDay(new Date(2027, 11, 15), 'uk')).toMatch(/^15 \S+ 2027$/);
  });

  it('asks the question that fits how far ahead the letter goes', () => {
    expect(en(letterQuestionKey('year'))).toBe('What do you want to tell yourself a year from now?');
    expect(en(letterQuestionKey(null))).toBe('What do you want to tell yourself on that day?');
  });

  it('adds the length of a spoken letter to when it was written', () => {
    const written = {
      id: 'l',
      writtenAt: new Date(2026, 11, 15, 21, 30),
      opensOn: new Date(2027, 11, 15),
      source: 'voice',
      text: '',
      durationMs: 48_000,
      hasRecording: true,
      openedAt: null,
      replyIds: [],
    } as const;

    expect(letterMeta(written, TODAY, 'en', en)).toBe('Written a year ago · 0:48');
    expect(letterMeta({ ...written, source: 'text', durationMs: null }, TODAY, 'en', en)).toBe('Written a year ago');
  });

  it('speaks of the voice when deleting only a letter that keeps one', () => {
    expect(en(letterDeleteBodyKey({ hasRecording: true }))).toBe('The letter and its voice will be gone from this phone.');
    expect(en(letterDeleteBodyKey({ hasRecording: false }))).toBe('The letter will be gone from this phone.');
  });
});
