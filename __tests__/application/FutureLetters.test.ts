import { AnswerFutureLetter } from '@/application/use-cases/AnswerFutureLetter';
import type { DeletedEntry } from '@/application/use-cases/DeleteEntry';
import { DeleteFutureLetter } from '@/application/use-cases/DeleteFutureLetter';
import { GetFutureLetters } from '@/application/use-cases/GetFutureLetters';
import { OpenFutureLetter } from '@/application/use-cases/OpenFutureLetter';
import { RenewLetterNotice } from '@/application/use-cases/RenewLetterNotice';
import { SealFutureLetter, type LetterDraft } from '@/application/use-cases/SealFutureLetter';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import {
  LetterAlreadyWaitingError,
  LetterDayOutOfRangeError,
  LetterNotFoundError,
  LetterStillSealedError,
} from '@/domain/errors/LetterErrors';
import { NothingWasSaidError } from '@/domain/errors/MoodEntryErrors';
import {
  FakeLetterNotice,
  FixedClock,
  InMemoryFutureLetters,
  InMemoryRecordingStore,
  SequentialIdGenerator,
} from './fakes';

const NOW = new Date(2026, 11, 15, 21, 30);
const NOTICE = { title: 'A letter from you', body: 'Written December 15, 2026.' };

function draft(overrides: Partial<LetterDraft> = {}): LetterDraft {
  return {
    opensOn: new Date(2027, 11, 15),
    source: 'voice',
    text: '  Hello from December.  ',
    durationMs: 48_000,
    takeUri: 'file:///cache/take.wav',
    notice: NOTICE,
    ...overrides,
  };
}

function letter(overrides: Partial<FutureLetter> = {}): FutureLetter {
  return {
    id: 'letter-1',
    writtenAt: new Date(2025, 11, 15, 21, 30),
    opensOn: new Date(2026, 11, 15),
    source: 'voice',
    text: 'Hello from last December.',
    durationMs: 48_000,
    hasRecording: true,
    openedAt: null,
    replyIds: [],
    wishes: [],
    wishesRead: false,
    ...overrides,
  };
}

function shelf() {
  const letters = new InMemoryFutureLetters();
  const voices = new InMemoryRecordingStore();
  const notice = new FakeLetterNotice();
  const clock = new FixedClock(NOW);
  const goneForGood: string[] = [];
  const deleteEntry = {
    execute: (id: string): Promise<DeletedEntry> =>
      Promise.resolve({
        restore: () => Promise.resolve(),
        settle: () => {
          goneForGood.push(id);

          return Promise.resolve();
        },
      }),
  };

  return {
    goneForGood,
    letters,
    voices,
    notice,
    clock,
    seal: new SealFutureLetter(letters, voices, notice, clock, new SequentialIdGenerator()),
    get: new GetFutureLetters(letters, clock),
    open: new OpenFutureLetter(letters, voices, clock),
    remove: new DeleteFutureLetter(letters, voices, notice, deleteEntry),
    renew: new RenewLetterNotice(letters, notice, clock),
  };
}

/** Lets the notice the sealing does not wait for land. */
async function settled(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe('sealing a letter to one\'s future self', () => {
  it('keeps the words, the voice and the day it opens, and is not yet opened', async () => {
    const { seal, letters, voices } = shelf();

    const sealed = await seal.execute(draft());

    expect(sealed).toEqual({
      id: 'entry-1',
      writtenAt: NOW,
      opensOn: new Date(2027, 11, 15),
      source: 'voice',
      text: 'Hello from December.',
      durationMs: 48_000,
      hasRecording: true,
      openedAt: null,
      replyIds: [],
      wishes: [],
      wishesRead: false,
    });
    expect(letters.all.get('entry-1')).toEqual(sealed);
    expect(voices.kept.get('entry-1')).toBe('file:///cache/take.wav');
  });

  it("asks for a notification at ten on the letter's morning, in the words given", async () => {
    const { seal, notice } = shelf();

    await seal.execute(draft({ opensOn: new Date(2027, 11, 15, 18, 0) }));
    await settled();

    expect(notice.scheduled).toEqual([{ at: new Date(2027, 11, 15, 10, 0), ...NOTICE }]);
  });

  it('is sealed when the notification is refused: its day still brings it to home', async () => {
    const { seal, notice, letters } = shelf();

    notice.granted = false;
    await seal.execute(draft());

    expect(letters.all.size).toBe(1);
  });

  it('keeps a voice nothing could be made out of: the voice is the letter', async () => {
    const { seal } = shelf();

    const sealed = await seal.execute(draft({ text: '' }));

    expect(sealed.text).toBe('');
    expect(sealed.hasRecording).toBe(true);
  });

  it('refuses a letter with neither words nor a voice', async () => {
    const { seal, letters } = shelf();

    await expect(seal.execute(draft({ text: '   ', takeUri: null }))).rejects.toBeInstanceOf(NothingWasSaidError);
    expect(letters.all.size).toBe(0);
  });

  it('keeps the words when the voice will not move, rather than losing the letter', async () => {
    const { seal, voices } = shelf();

    voices.failOnKeep = true;
    const sealed = await seal.execute(draft());

    expect(sealed.hasRecording).toBe(false);
    expect(sealed.text).toBe('Hello from December.');
  });

  it('keeps no voice while recordings are not kept', async () => {
    const { seal, voices } = shelf();

    const sealed = await seal.execute(draft({ takeUri: null }));

    expect(sealed.hasRecording).toBe(false);
    expect(voices.kept.size).toBe(0);
  });

  it('opens no sooner than tomorrow and no later than ten years on', async () => {
    const { seal } = shelf();

    await expect(seal.execute(draft({ opensOn: new Date(2026, 11, 15, 23, 0) }))).rejects.toBeInstanceOf(
      LetterDayOutOfRangeError,
    );
    await expect(seal.execute(draft({ opensOn: new Date(2036, 11, 16) }))).rejects.toBeInstanceOf(
      LetterDayOutOfRangeError,
    );
    await expect(seal.execute(draft({ opensOn: new Date(2026, 11, 16) }))).resolves.toMatchObject({
      opensOn: new Date(2026, 11, 16),
    });
  });

  it('waits for one letter at a time, an opened one aside', async () => {
    const { seal, letters } = shelf();

    await letters.save(letter({ id: 'old', openedAt: new Date(2026, 11, 15, 10, 0) }));
    await seal.execute(draft());

    await expect(seal.execute(draft())).rejects.toBeInstanceOf(LetterAlreadyWaitingError);
  });
});

describe('the letters as "Me" and home show them', () => {
  it('has nothing to show before the first letter', async () => {
    expect(await shelf().get.execute()).toEqual({
      sealed: null,
      due: null,
      opened: null,
      count: 0,
      since: null,
    });
  });

  it('tells a sealed letter from one whose day has come and the newest one opened', async () => {
    const { get, letters } = shelf();
    const sealed = letter({ id: 'sealed', opensOn: new Date(2027, 5, 15) });
    const due = letter({ id: 'due', opensOn: new Date(2026, 11, 15) });
    const older = letter({ id: 'older', openedAt: new Date(2026, 0, 3, 10, 0) });
    const newer = letter({ id: 'newer', openedAt: new Date(2026, 6, 1, 10, 0) });

    for (const each of [sealed, due, older, newer]) {
      await letters.save(each);
    }

    expect(await get.execute()).toEqual({
      sealed,
      due,
      opened: newer,
      count: 4,
      since: due.writtenAt,
    });
  });
});

describe('answering an opened letter', () => {
  const OPENED = new Date(2026, 11, 15, 10, 0);

  it('remembers the entry that answers it, after any earlier one', async () => {
    const { letters } = shelf();
    const answer = new AnswerFutureLetter(letters);

    await letters.save(letter({ openedAt: OPENED, replyIds: ['entry-a'] }));
    const answered = await answer.execute('letter-1', 'entry-b');

    expect(letters.all.get('letter-1')?.replyIds).toEqual(['entry-a', 'entry-b']);
    // What the page goes back to: its question before deleting counts the replies.
    expect(answered?.replyIds).toEqual(['entry-a', 'entry-b']);
  });

  it('remembers the same entry once', async () => {
    const { letters } = shelf();
    const answer = new AnswerFutureLetter(letters);

    await letters.save(letter({ openedAt: OPENED }));
    await answer.execute('letter-1', 'entry-a');
    await answer.execute('letter-1', 'entry-a');

    expect(letters.all.get('letter-1')?.replyIds).toEqual(['entry-a']);
  });

  it('does nothing for a letter deleted meanwhile, or one still sealed', async () => {
    const { letters } = shelf();
    const answer = new AnswerFutureLetter(letters);

    await letters.save(letter({ id: 'sealed', opensOn: new Date(2027, 5, 15) }));

    await expect(answer.execute('gone', 'entry-a')).resolves.toBeNull();
    await expect(answer.execute('sealed', 'entry-a')).resolves.toBeNull();

    expect(letters.all.get('sealed')?.replyIds).toEqual([]);
    expect(letters.all.has('gone')).toBe(false);
  });
});

describe('opening a letter', () => {
  it('opens it on its day, for the first time, with its voice', async () => {
    const { open, letters, voices } = shelf();

    await letters.save(letter());
    await voices.keep('letter-1', 'file:///letter-voices/letter-1.m4a');

    const opened = await open.execute('letter-1');

    expect(opened).toEqual({
      letter: { ...letter(), openedAt: NOW },
      recordingUri: 'file:///letter-voices/letter-1.m4a',
      firstTime: true,
    });
    expect(letters.all.get('letter-1')?.openedAt).toEqual(NOW);
  });

  it('reads an opened letter again without opening it again', async () => {
    const { open, letters } = shelf();
    const openedAt = new Date(2026, 11, 15, 10, 0);

    await letters.save(letter({ openedAt, hasRecording: false }));

    expect(await open.execute('letter-1')).toEqual({
      letter: letter({ openedAt, hasRecording: false }),
      recordingUri: null,
      firstTime: false,
    });
  });

  it('will not open a letter before its day', async () => {
    const { open, letters } = shelf();

    await letters.save(letter({ opensOn: new Date(2026, 11, 16) }));

    await expect(open.execute('letter-1')).rejects.toBeInstanceOf(LetterStillSealedError);
    expect(letters.all.get('letter-1')?.openedAt).toBeNull();
  });

  it('says so when the letter is gone', async () => {
    await expect(shelf().open.execute('missing')).rejects.toBeInstanceOf(LetterNotFoundError);
  });
});

describe('deleting a letter', () => {
  it('takes the voice with it and calls off the morning it would have come', async () => {
    const { remove, letters, voices, notice } = shelf();

    await letters.save(letter({ opensOn: new Date(2027, 11, 15) }));
    await voices.keep('letter-1', 'file:///letter-voices/letter-1.m4a');

    await remove.execute('letter-1');

    expect(letters.all.size).toBe(0);
    expect(voices.discarded).toEqual(['letter-1']);
    expect(notice.cancelled).toBe(1);
  });

  it('leaves the notifications alone for a letter already opened', async () => {
    const { remove, letters, notice } = shelf();

    await letters.save(letter({ openedAt: new Date(2026, 11, 15, 10, 0) }));
    await remove.execute('letter-1');

    expect(notice.cancelled).toBe(0);
  });

  it('takes what was said back to it, which is read nowhere else', async () => {
    const { remove, letters, goneForGood } = shelf();

    await letters.save(letter({ openedAt: new Date(2026, 11, 15, 10, 0), replyIds: ['reply-a', 'reply-b'] }));
    await remove.execute('letter-1');

    expect(goneForGood).toEqual(['reply-a', 'reply-b']);
    expect(letters.all.size).toBe(0);
  });

  it('keeps the letter when a reply would not go, so it does not turn up in the journal', async () => {
    const { letters, voices, notice } = shelf();
    const remove = new DeleteFutureLetter(letters, voices, notice, {
      execute: () => Promise.reject(new LetterNotFoundError('reply-a')),
    });

    await letters.save(letter({ openedAt: new Date(2026, 11, 15, 10, 0), replyIds: ['reply-a'] }));

    await expect(remove.execute('letter-1')).rejects.toBeInstanceOf(LetterNotFoundError);
    expect(letters.all.has('letter-1')).toBe(true);
  });
});

describe("renewing a letter's morning", () => {
  const textFor = (each: FutureLetter): { title: string; body: string } => ({ title: 'Letter', body: each.id });

  it('asks again for the sealed letter, as after a restore', async () => {
    const { renew, letters, notice } = shelf();

    await letters.save(letter({ id: 'later', opensOn: new Date(2028, 0, 1) }));
    await letters.save(letter({ id: 'sooner', opensOn: new Date(2027, 2, 1) }));

    expect(await renew.execute(textFor)).toBe(true);
    expect(notice.scheduled).toEqual([{ at: new Date(2027, 2, 1, 10, 0), title: 'Letter', body: 'sooner' }]);
  });

  it('asks for nothing when no letter waits, or its morning has passed', async () => {
    const { renew, letters, notice, clock } = shelf();

    expect(await renew.execute(textFor)).toBe(false);

    await letters.save(letter({ opensOn: new Date(2026, 11, 16) }));
    clock.set(new Date(2026, 11, 15, 23, 0));
    expect(await renew.execute(textFor)).toBe(true);

    notice.scheduled.length = 0;
    clock.set(new Date(2026, 11, 16, 10, 30));
    expect(await renew.execute(textFor)).toBe(false);
    expect(notice.scheduled).toEqual([]);
  });
});
