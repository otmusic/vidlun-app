import { GetMonthMood } from '@/application/use-cases/GetMonthMood';
import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { MoodScore } from '@/domain/value-objects/MoodScore';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';

let nextId = 0;

function entryOn(date: Date, mood: number | null, contextTags: readonly string[] = []): MoodEntry {
  nextId += 1;

  return MoodEntry.create({
    id: `entry-${nextId}`,
    createdAt: date,
    source: 'voice',
    rawTranscript: 'raw',
    cleanTranscript: 'Something happened today.',
    mood: mood === null ? null : MoodScore.of(mood),
    confidence: Confidence.of(0.9),
    contextTags,
  });
}

async function monthOf(entries: readonly MoodEntry[], month = new Date(2026, 9, 14)) {
  const repository = new InMemoryMoodEntryRepository();

  for (const entry of entries) {
    await repository.save(entry);
  }

  return new GetMonthMood(repository).execute(month);
}

describe('GetMonthMood', () => {
  it('gives every day of the month, from the first, whatever day it was asked for', async () => {
    const month = await monthOf([], new Date(2026, 9, 20, 15, 0));

    expect(month.monthStart).toEqual(new Date(2026, 9, 1));
    expect(month.days).toHaveLength(31);
    expect(month.days[0]?.date).toEqual(new Date(2026, 9, 1));
    expect(month.days[30]?.date).toEqual(new Date(2026, 9, 31));
  });

  it('knows a short month is short', async () => {
    const month = await monthOf([], new Date(2026, 1, 10));

    expect(month.days).toHaveLength(28);
  });

  it('averages a day with several entries, as the week does, and leaves an untracked day empty', async () => {
    const month = await monthOf([
      entryOn(new Date(2026, 9, 13, 9, 0), 2),
      entryOn(new Date(2026, 9, 13, 21, 0), 3),
    ]);

    expect(month.days[12]).toEqual(expect.objectContaining({ averageMood: 2.5, entryCount: 2 }));
    expect(month.days[13]).toEqual(expect.objectContaining({ averageMood: null, entryCount: 0 }));
  });

  it('keeps only the month, oldest first, for a chosen day to show', async () => {
    const late = entryOn(new Date(2026, 9, 31, 22, 0), 4);
    const early = entryOn(new Date(2026, 9, 1, 8, 0), 3);

    const month = await monthOf([
      entryOn(new Date(2026, 8, 30, 23, 0), 1),
      late,
      early,
      entryOn(new Date(2026, 10, 1, 0, 30), 5),
    ]);

    expect(month.entries.map((entry) => entry.id)).toEqual([early.id, late.id]);
  });

  it('counts the most frequent mood instead of averaging the month', async () => {
    const month = await monthOf([
      entryOn(new Date(2026, 9, 2), 5),
      entryOn(new Date(2026, 9, 3), 1),
      entryOn(new Date(2026, 9, 4), 4),
      entryOn(new Date(2026, 9, 5), 4),
      entryOn(new Date(2026, 9, 6), null),
    ]);

    expect(month.topMoods).toEqual([4]);
    expect(month.topMoodCount).toBe(2);
    expect(month.moodCount).toBe(4);
  });

  it('names every mood in a tie, the highest first, rather than picking one', async () => {
    const month = await monthOf([
      entryOn(new Date(2026, 9, 2), 2),
      entryOn(new Date(2026, 9, 3), 4),
      entryOn(new Date(2026, 9, 4), 2),
      entryOn(new Date(2026, 9, 5), 4),
    ]);

    expect(month.topMoods).toEqual([4, 2]);
  });

  it('has no most frequent mood when no entry gave one', async () => {
    const month = await monthOf([entryOn(new Date(2026, 9, 2), null)]);

    expect(month.topMoods).toEqual([]);
    expect(month.topMoodCount).toBe(0);
    expect(month.moodCount).toBe(0);
  });

  it('takes the topic on the most entries, counting an entry once however often it says it', async () => {
    const month = await monthOf([
      entryOn(new Date(2026, 9, 2), 3, ['sleep']),
      entryOn(new Date(2026, 9, 3), 3, ['work', 'sleep']),
      entryOn(new Date(2026, 9, 4), 3, ['work']),
      entryOn(new Date(2026, 9, 5), 3, ['work']),
    ]);

    expect(month.topTopic).toEqual({ tag: 'work', entryCount: 3 });
  });

  it('breaks a tie between topics alphabetically, as "Your topics" does', async () => {
    const month = await monthOf([
      entryOn(new Date(2026, 9, 2), 3, ['walk']),
      entryOn(new Date(2026, 9, 3), 3, ['family']),
    ]);

    expect(month.topTopic?.tag).toBe('family');
  });

  it('has no topic of the month when no entry had one', async () => {
    const month = await monthOf([entryOn(new Date(2026, 9, 2), 3)]);

    expect(month.topTopic).toBeNull();
  });
});
