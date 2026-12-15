import { fullDayOf } from '@/presentation/components/dayWord';

describe('fullDayOf', () => {
  const wednesday = new Date(2026, 10, 18, 21, 0);

  it('names the weekday, the day and the month', () => {
    expect(fullDayOf(wednesday, 'en')).toBe('Wednesday, November 18');
  });

  it('starts with a capital where the language writes the weekday in lower case', () => {
    const raw = wednesday.toLocaleDateString('uk', { weekday: 'long', day: 'numeric', month: 'long' });
    const shown = fullDayOf(wednesday, 'uk');

    expect(raw.slice(0, 1)).not.toBe(raw.slice(0, 1).toUpperCase());
    expect(shown).toBe(`${raw.slice(0, 1).toUpperCase()}${raw.slice(1)}`);
  });
});
