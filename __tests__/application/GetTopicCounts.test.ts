import { GetTopicCounts } from '@/application/use-cases/GetTopicCounts';
import { MoodEntry, type MoodEntryProps } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { MoodScore } from '@/domain/value-objects/MoodScore';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';

import { FixedClock } from './fakes';

const NOW = new Date(2026, 11, 14, 18, 0);

let nextId = 0;

function entry(createdAt: Date, contextTags: readonly string[]): MoodEntry {
  nextId += 1;

  return MoodEntry.create({
    id: `entry-${nextId}`,
    createdAt,
    source: 'voice',
    rawTranscript: 'anything',
    cleanTranscript: 'Anything.',
    mood: MoodScore.of(3),
    contextTags,
    confidence: Confidence.of(0.9),
  } satisfies MoodEntryProps);
}

function inMonth(month: number, contextTags: readonly string[]): MoodEntry {
  return entry(new Date(2026, month, 10, 20, 0), contextTags);
}

async function countsOf(
  entries: readonly MoodEntry[],
  input?: { readonly from?: Date; readonly to?: Date },
) {
  const repository = new InMemoryMoodEntryRepository();

  for (const each of entries) {
    await repository.save(each);
  }

  return new GetTopicCounts(repository, new FixedClock(NOW)).execute(input);
}

describe('the topics of a period', () => {
  it('opens on the whole journal, counting every month up to the end of today, most first', async () => {
    const counts = await countsOf([
      inMonth(3, ['work', 'sleep']),
      inMonth(7, ['work']),
      inMonth(10, ['work', 'family']),
      entry(new Date(2026, 11, 14, 9, 0), ['sleep']),
    ]);

    expect(counts.topics).toEqual([
      { tag: 'work', entryCount: 3 },
      { tag: 'sleep', entryCount: 2 },
      { tag: 'family', entryCount: 1 },
    ]);
    expect(counts.to).toEqual(new Date(2026, 11, 15));
  });

  it('counts the entries that carry a topic, each once, leaving out those without one', async () => {
    const counts = await countsOf([inMonth(3, ['work', 'sleep']), inMonth(7, ['work']), inMonth(8, [])]);

    expect(counts.entryCount).toBe(2);
  });

  it('counts only the entries inside the period picked', async () => {
    const counts = await countsOf([inMonth(3, ['work']), inMonth(10, ['sleep']), inMonth(11, ['family'])], {
      from: new Date(2026, 10, 1),
      to: new Date(2026, 11, 1),
    });

    expect(counts.topics).toEqual([{ tag: 'sleep', entryCount: 1 }]);
    expect(counts.from).toEqual(new Date(2026, 10, 1));
  });

  it('counts a topic once per entry, however often the entry names it', async () => {
    const counts = await countsOf([inMonth(5, ['work', 'work', 'work']), inMonth(6, ['sleep'])]);

    expect(counts.topics).toContainEqual({ tag: 'work', entryCount: 1 });
  });

  it('keeps every topic, and breaks a tie by the topic itself so the page reads the same twice', async () => {
    const counts = await countsOf([inMonth(1, ['f', 'e', 'd', 'c', 'b', 'a']), inMonth(2, ['a'])]);

    expect(counts.topics.map((each) => each.tag)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('has nothing to show for a period without topics', async () => {
    expect((await countsOf([inMonth(4, [])])).topics).toEqual([]);
  });
});
