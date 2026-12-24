import type { FutureLetter } from '@/domain/entities/FutureLetter';
import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';
import { JournalWithoutReplies } from '@/infrastructure/persistence/JournalWithoutReplies';
import { InMemoryFutureLetters } from '../application/fakes';

function entry(id: string, day: number): MoodEntry {
  return MoodEntry.create({
    id,
    createdAt: new Date(2026, 11, day, 12, 0),
    source: 'text',
    rawTranscript: 'Said.',
    cleanTranscript: 'Said.',
    mood: null,
    confidence: Confidence.of(0.9),
    emotionIds: [],
  });
}

function letter(id: string, replyIds: readonly string[]): FutureLetter {
  return {
    id,
    writtenAt: new Date(2025, 11, 15),
    opensOn: new Date(2026, 11, 15),
    source: 'text',
    text: 'Hello.',
    durationMs: null,
    hasRecording: false,
    openedAt: new Date(2026, 11, 15, 10, 0),
    replyIds,
    wishes: [],
    wishesRead: false,
  };
}

async function shelf() {
  const entries = new InMemoryMoodEntryRepository();
  const letters = new InMemoryFutureLetters();

  for (const [id, day] of [['a', 10], ['reply-1', 15], ['b', 16], ['reply-2', 17], ['c', 18]] as const) {
    await entries.save(entry(id, day));
  }

  await letters.save(letter('first', ['reply-1']));
  await letters.save(letter('second', ['reply-2']));

  return { entries, letters, journal: new JournalWithoutReplies(entries, letters) };
}

const ids = (list: readonly MoodEntry[]): readonly string[] => list.map((each) => each.id);

describe('the journal without the replies to letters', () => {
  it('lists every entry but what was said back to a letter', async () => {
    const { journal } = await shelf();

    expect(ids(await journal.findAll())).toEqual(['c', 'b', 'a']);
    expect(ids(await journal.findBetween(new Date(2026, 11, 15), new Date(2026, 11, 18)))).toEqual(['b']);
  });

  it('gives as many of the newest entries as were asked for, the replies among them aside', async () => {
    const { journal } = await shelf();

    expect(ids(await journal.findRecent(1))).toEqual(['c']);
    expect(ids(await journal.findRecent(3))).toEqual(['c', 'b', 'a']);
  });

  it('still finds a reply by its id, for its own page', async () => {
    const { journal } = await shelf();

    expect((await journal.findById('reply-1'))?.id).toBe('reply-1');
  });

  it('leaves an entry out from the moment it is tied to a letter', async () => {
    const { journal, letters } = await shelf();

    await journal.save(entry('said-now', 19));
    expect(ids(await journal.findRecent(1))).toEqual(['said-now']);

    await letters.save(letter('second', ['reply-2', 'said-now']));
    expect(ids(await journal.findRecent(1))).toEqual(['c']);
  });

  it('saves to and deletes from the store it reads', async () => {
    const { journal, entries } = await shelf();

    await journal.delete('a');

    expect(await entries.findById('a')).toBeNull();
  });
});
