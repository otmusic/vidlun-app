import { createTranslator } from '@/i18n';
import { lengthOnCard, lengthSpoken } from '@/presentation/components/recordingLength';

const uk = createTranslator('uk');
const en = createTranslator('en');

describe('how long a recording runs, on its card', () => {
  it('reads like a voice message', () => {
    expect(lengthOnCard(102_400)).toBe('1:42');
    expect(lengthOnCard(48_000)).toBe('0:48');
    expect(lengthOnCard(300_000)).toBe('5:00');
    expect(lengthOnCard(59_600)).toBe('1:00');
  });

  it('never says a kept take ran for no time', () => {
    expect(lengthOnCard(300)).toBe('0:01');
  });

  it('is said in words, so VoiceOver does not read it as a time of day', () => {
    // Each part takes the form its own number calls for.
    expect(lengthSpoken(102_400, 'uk', uk)).toBe(
      `${uk('feed.minuteOne', { count: 1 })} ${uk('feed.secondFew', { count: 42 })}`,
    );
    expect(lengthSpoken(291_000, 'uk', uk)).toBe(
      `${uk('feed.minuteFew', { count: 4 })} ${uk('feed.secondOne', { count: 51 })}`,
    );
    expect(lengthSpoken(48_000, 'uk', uk)).toBe(uk('feed.secondMany', { count: 48 }));
    expect(lengthSpoken(300_000, 'uk', uk)).toBe(uk('feed.minuteMany', { count: 5 }));
    expect(lengthSpoken(61_000, 'en', en)).toBe('1 minute 1 second');
    expect(lengthSpoken(122_000, 'en', en)).toBe('2 minutes 2 seconds');
  });
});
