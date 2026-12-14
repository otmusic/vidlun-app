import { GetTopicPage, stepFor } from '@/application/use-cases/GetTopicPage';
import { MoodEntry, type MoodEntryProps } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { MoodScore } from '@/domain/value-objects/MoodScore';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';

import { FixedClock } from './fakes';

/** A Monday evening: this week starts today. */
const NOW = new Date(2026, 11, 14, 18, 0);
const WHOLE_JOURNAL = { from: new Date(2000, 0, 1), to: new Date(2026, 11, 15) };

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

async function pageOf(
  entries: readonly MoodEntry[],
  tag = 'work',
  period: { readonly from: Date; readonly to: Date } = WHOLE_JOURNAL,
) {
  const repository = new InMemoryMoodEntryRepository();

  for (const each of entries) {
    await repository.save(each);
  }

  return new GetTopicPage(repository, new FixedClock(NOW)).execute({ tag, ...period });
}

describe("a topic's own page", () => {
  it('counts the entries of the period that carry the topic', async () => {
    const page = await pageOf(
      [
        entry(new Date(2026, 10, 3, 9, 0), ['work']),
        entry(new Date(2026, 11, 2, 9, 0), ['work', 'sleep']),
        entry(new Date(2026, 11, 3, 9, 0), ['sleep']),
      ],
      'work',
      { from: new Date(2026, 11, 1), to: new Date(2026, 11, 15) },
    );

    expect(page.entryCount).toBe(1);
  });

  it('goes week by week over a month or less, from the period\'s first day to today', async () => {
    const page = await pageOf(
      [
        entry(new Date(2026, 11, 14, 9, 0), ['work']),
        entry(new Date(2026, 11, 13, 21, 0), ['work']),
        entry(new Date(2026, 11, 8, 9, 0), ['work']),
        entry(new Date(2026, 10, 30, 9, 0), ['work']),
      ],
      'work',
      { from: new Date(2026, 11, 1), to: new Date(2027, 0, 1) },
    );

    expect(page.step).toBe('week');
    expect(page.bars).toEqual([
      { start: new Date(2026, 11, 1), entryCount: 0, current: false },
      { start: new Date(2026, 11, 7), entryCount: 2, current: false },
      { start: new Date(2026, 11, 14), entryCount: 1, current: true },
    ]);
  });

  it('goes month by month over half a year, starting where the journal does', async () => {
    const page = await pageOf([
      entry(new Date(2026, 6, 2, 9, 0), ['work']),
      entry(new Date(2026, 6, 20, 9, 0), ['work']),
      entry(new Date(2026, 9, 1, 9, 0), ['sleep']),
      entry(new Date(2026, 11, 14, 8, 0), ['work']),
    ]);

    expect(page.step).toBe('month');
    expect(page.bars.map((bar) => bar.entryCount)).toEqual([2, 0, 0, 0, 0, 1]);
    expect(page.bars[0]?.start).toEqual(new Date(2026, 6, 2));
    expect(page.bars[1]?.start).toEqual(new Date(2026, 7, 1));
    expect(page.bars.map((bar) => bar.current)).toEqual([false, false, false, false, false, true]);
  });

  it('marks no bar as now when the period is over', async () => {
    const page = await pageOf([entry(new Date(2026, 10, 3, 9, 0), ['work'])], 'work', {
      from: new Date(2026, 10, 1),
      to: new Date(2026, 11, 1),
    });

    expect(page.step).toBe('week');
    expect(page.bars.at(-1)?.start).toEqual(new Date(2026, 10, 30));
    expect(page.bars.some((bar) => bar.current)).toBe(false);
  });

  it('picks the step by how long the period is', () => {
    expect(stepFor(new Date(2026, 11, 1), new Date(2026, 11, 15))).toBe('week');
    expect(stepFor(new Date(2026, 10, 1), new Date(2026, 11, 6))).toBe('week');
    expect(stepFor(new Date(2026, 9, 1), new Date(2026, 11, 15))).toBe('month');
    expect(stepFor(new Date(2025, 6, 1), new Date(2026, 11, 15))).toBe('month');
    expect(stepFor(new Date(2025, 0, 1), new Date(2026, 11, 15))).toBe('quarter');
    expect(stepFor(new Date(2021, 0, 1), new Date(2026, 11, 15))).toBe('year');
  });

  it('names the other topics of the same entries, most frequent first and three at most', async () => {
    const page = await pageOf([
      entry(new Date(2026, 11, 1, 9, 0), ['work', 'deadline', 'sleep']),
      entry(new Date(2026, 11, 2, 9, 0), ['work', 'deadline', 'team']),
      entry(new Date(2026, 11, 3, 9, 0), ['work', 'money']),
      entry(new Date(2026, 11, 4, 9, 0), ['sleep', 'family']),
    ]);

    expect(page.together).toEqual([
      { tag: 'deadline', entryCount: 2 },
      { tag: 'money', entryCount: 1 },
      { tag: 'sleep', entryCount: 1 },
    ]);
  });

  it('keeps the two newest entries of the period, newest first', async () => {
    const oldest = entry(new Date(2026, 11, 1, 9, 0), ['work']);
    const newest = entry(new Date(2026, 11, 9, 21, 5), ['work']);
    const middle = entry(new Date(2026, 11, 5, 18, 40), ['work']);

    const page = await pageOf([oldest, newest, middle]);

    expect(page.latest.map((each) => each.id)).toEqual([newest.id, middle.id]);
  });

  it('has an empty page for a topic no entry carries', async () => {
    const page = await pageOf([entry(new Date(2026, 11, 1, 9, 0), ['sleep'])]);

    expect(page.entryCount).toBe(0);
    expect(page.together).toEqual([]);
    expect(page.latest).toEqual([]);
    expect(page.bars.every((bar) => bar.entryCount === 0)).toBe(true);
  });
});
