import { createTranslator } from '@/i18n';
import {
  letterDay,
  letterDeleteBody,
  letterMonth,
  letterQuestionKey,
  lettersSince,
  openedMeta,
  quoted,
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

  it('says how many letters there are and since which month', () => {
    const since = new Date(2025, 11, 28);

    expect(lettersSince(3, since, 'en', en)).toBe('3 letters since December 2025');
    expect(lettersSince(1, since, 'en', en)).toBe('1 letter since December 2025');
    // The month as it stands beside a day, without the day.
    expect(`28 ${letterMonth(since, 'uk')}`).toBe(letterDay(since, 'uk'));
  });

  it('quotes a short letter whole, and a long one to a word', () => {
    expect(quoted('  I fear less.\n The move was right.  ', en)).toBe('\u201cI fear less. The move was right.\u201d');

    const long = quoted(`${'Hello from December, '.repeat(10)}goodbye.`, en) ?? '';

    expect(long.length).toBeLessThanOrEqual(93);
    expect(long).toMatch(/^\u201cHello from December, .*[a-zA-Z]\u2026\u201d$/);
  });

  it('quotes nothing of a voice that could not be made out', () => {
    expect(quoted('  ', en)).toBeNull();
  });

  it('says how long an opened letter runs and when it was opened, and leaves how it was made to its mark', () => {
    const opened = {
      id: 'l',
      writtenAt: new Date(2026, 11, 15),
      opensOn: new Date(2027, 11, 15),
      source: 'voice',
      text: 'Hello.',
      durationMs: 48_000,
      hasRecording: true,
      openedAt: new Date(2027, 11, 15, 10, 5),
      replyIds: [],
      wishes: [],
      wishesRead: false,
    } as const;

    expect(openedMeta(opened, 'en', en)).toBe('0:48 · opened December 15, 2027');
    expect(openedMeta({ ...opened, source: 'text', durationMs: null }, 'en', en)).toBe('Opened December 15, 2027');
  });

  it('speaks of the voice when deleting only a letter that keeps one', () => {
    expect(letterDeleteBody({ hasRecording: true, replyIds: [] }, en)).toBe('The letter and its voice will be gone from this phone.');
    expect(letterDeleteBody({ hasRecording: false, replyIds: [] }, en)).toBe('The letter will be gone from this phone.');
  });

  it('says that the replies go with the letter', () => {
    expect(letterDeleteBody({ hasRecording: false, replyIds: ['a'] }, en)).toBe(
      'The letter will be gone from this phone. Your reply to it will be gone too.',
    );
    expect(letterDeleteBody({ hasRecording: false, replyIds: ['a', 'b'] }, en)).toBe(
      'The letter will be gone from this phone. Your replies to it will be gone too.',
    );
  });
});
