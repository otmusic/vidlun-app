import { GetLetterDay } from '@/application/use-cases/GetLetterDay';
import { MoodEntry, type MoodEntryProps } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { MoodScore } from '@/domain/value-objects/MoodScore';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';

/** A Tuesday afternoon: the week runs from Monday 14 to Sunday 20 December. */
const WRITTEN = new Date(2026, 11, 15, 15, 30);

function entry(id: string, createdAt: Date): MoodEntry {
  return MoodEntry.create({
    id,
    createdAt,
    source: 'voice',
    rawTranscript: 'anything',
    cleanTranscript: 'Anything.',
    mood: MoodScore.of(3),
    confidence: Confidence.of(0.9),
  } satisfies MoodEntryProps);
}

async function dayOf(entries: readonly MoodEntry[]) {
  const repository = new InMemoryMoodEntryRepository();

  for (const each of entries) {
    await repository.save(each);
  }

  return new GetLetterDay(repository).execute(WRITTEN);
}

describe("the journal on the day a letter was written", () => {
  it("lists that day's entries from the morning on, and no other day's", async () => {
    const day = await dayOf([
      entry('evening', new Date(2026, 11, 15, 22, 10)),
      entry('monday', new Date(2026, 11, 14, 9, 0)),
      entry('morning', new Date(2026, 11, 15, 8, 20)),
      entry('wednesday', new Date(2026, 11, 16, 7, 0)),
    ]);

    expect(day.entries.map((each) => each.id)).toEqual(['morning', 'evening']);
  });

  it('keeps the day to its own midnights', async () => {
    const day = await dayOf([
      entry('last-minute', new Date(2026, 11, 15, 23, 59)),
      entry('first-minute', new Date(2026, 11, 15, 0, 0)),
      entry('next-midnight', new Date(2026, 11, 16, 0, 0)),
      entry('night-before', new Date(2026, 11, 14, 23, 59)),
    ]);

    expect(day.entries.map((each) => each.id)).toEqual(['first-minute', 'last-minute']);
  });

  it('counts the whole week from Monday to Sunday, the day included, newest first', async () => {
    const day = await dayOf([
      entry('sunday-before', new Date(2026, 11, 13, 20, 0)),
      entry('monday', new Date(2026, 11, 14, 9, 0)),
      entry('tuesday', new Date(2026, 11, 15, 8, 20)),
      entry('sunday', new Date(2026, 11, 20, 21, 0)),
      entry('monday-after', new Date(2026, 11, 21, 8, 0)),
    ]);

    expect(day.weekEntryIds).toEqual(['sunday', 'tuesday', 'monday']);
    expect(day.weekStart).toEqual(new Date(2026, 11, 14));
  });

  it('is empty when nothing was written that week', async () => {
    const day = await dayOf([entry('long-after', new Date(2027, 11, 15, 10, 0))]);

    expect(day.entries).toEqual([]);
    expect(day.weekEntryIds).toEqual([]);
    expect(day.openUnpaid.size).toBe(0);
  });

  it("locks the day's entries without a subscription once anything newer was written", async () => {
    const day = await dayOf([
      entry('that-day', new Date(2026, 11, 15, 8, 20)),
      entry('a-year-on', new Date(2027, 11, 15, 10, 0)),
    ]);

    expect(day.openUnpaid.size).toBe(0);
  });

  it("reads the day's last entry without a subscription when it is still the journal's newest", async () => {
    const day = await dayOf([
      entry('morning', new Date(2026, 11, 15, 8, 20)),
      entry('evening', new Date(2026, 11, 15, 22, 10)),
    ]);

    expect([...day.openUnpaid]).toEqual(['evening']);
  });
});
