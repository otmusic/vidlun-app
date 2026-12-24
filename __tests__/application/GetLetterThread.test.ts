import { GetFutureLetters } from '@/application/use-cases/GetFutureLetters';
import { GetLetterThread } from '@/application/use-cases/GetLetterThread';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';
import { FixedClock, InMemoryFutureLetters } from './fakes';

const NOW = new Date(2027, 11, 16, 12, 0);

function letter(overrides: Partial<FutureLetter> & Pick<FutureLetter, 'id' | 'writtenAt'>): FutureLetter {
  return {
    opensOn: new Date(overrides.writtenAt.getFullYear() + 1, overrides.writtenAt.getMonth(), overrides.writtenAt.getDate()),
    source: 'text',
    text: 'Hello from back then.',
    durationMs: null,
    hasRecording: false,
    openedAt: null,
    replyIds: [],
    wishes: [],
    wishesRead: false,
    ...overrides,
  };
}

const FIRST = letter({
  id: 'first',
  writtenAt: new Date(2025, 11, 28),
  openedAt: new Date(2026, 11, 28),
  replyIds: ['reply-a', 'reply-gone', 'reply-b'],
  wishes: [],
  wishesRead: false,
});
const SECOND = letter({
  id: 'second',
  writtenAt: new Date(2026, 11, 15),
  openedAt: new Date(2027, 11, 15),
  replyIds: ['reply-c'],
  wishes: [],
  wishesRead: false,
});
const SEALED = letter({ id: 'sealed', writtenAt: new Date(2027, 11, 16), text: 'Not yet.' });

function reply(id: string, createdAt: Date): MoodEntry {
  return MoodEntry.create({
    id,
    createdAt,
    source: 'text',
    rawTranscript: 'I fear less.',
    cleanTranscript: 'I fear less.',
    mood: null,
    confidence: Confidence.of(0.9),
    emotionIds: [],
  });
}

async function shelf(letters: readonly FutureLetter[]) {
  const kept = new InMemoryFutureLetters();
  const entries = new InMemoryMoodEntryRepository();
  const clock = new FixedClock(NOW);

  for (const each of letters) {
    await kept.save(each);
  }

  await entries.save(reply('reply-a', new Date(2026, 11, 28, 20, 0)));
  await entries.save(reply('reply-b', new Date(2027, 0, 3, 9, 0)));
  await entries.save(reply('reply-c', new Date(2027, 11, 15, 21, 0)));

  return {
    thread: await new GetLetterThread(kept, entries, clock).execute(),
    counted: await new GetFutureLetters(kept, clock).execute(),
  };
}

describe('the letters on one thread', () => {
  it('goes from the oldest letter down to the one still sealed', async () => {
    const { thread } = await shelf([SEALED, SECOND, FIRST]);

    expect(thread.letters.map((each) => [each.id, each.state])).toEqual([
      ['first', 'opened'],
      ['second', 'opened'],
      ['sealed', 'sealed'],
    ]);
  });

  it('puts under a letter what was said back to it, leaving out a reply since deleted', async () => {
    const { thread } = await shelf([FIRST, SECOND]);
    const replies = thread.letters.map((each) => (each.state === 'opened' ? each.replies.map((entry) => entry.id) : null));

    expect(replies).toEqual([['reply-a', 'reply-b'], ['reply-c']]);
  });

  it('says of a letter not opened yet only when it was written and when it opens', async () => {
    const due = letter({ id: 'due', writtenAt: new Date(2026, 11, 16), text: 'Open me.' });
    const { thread } = await shelf([due, SEALED]);

    expect(thread.letters).toEqual([
      { state: 'due', id: 'due', writtenAt: due.writtenAt, opensOn: due.opensOn },
      { state: 'sealed', id: 'sealed', writtenAt: SEALED.writtenAt, opensOn: SEALED.opensOn },
    ]);
  });

  it('counts every letter from the first one written, the sealed one too', async () => {
    const { counted } = await shelf([SEALED, SECOND, FIRST]);

    expect(counted.count).toBe(3);
    expect(counted.since).toEqual(FIRST.writtenAt);
  });

  it('counts none, since no day, before the first letter', async () => {
    const { counted } = await shelf([]);

    expect(counted.count).toBe(0);
    expect(counted.since).toBeNull();
  });
});
