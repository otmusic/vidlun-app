import type { FutureLetter } from '@/domain/entities/FutureLetter';
import { AsyncStorageFutureLetters } from '@/infrastructure/persistence/AsyncStorageFutureLetters';
import { fromStoredLetter, toStoredLetter } from '@/infrastructure/persistence/futureLetterMapper';
import { ExpoLetterNotice } from '@/infrastructure/system/ExpoLetterNotice';
import { kindOf, opensOf } from '@/infrastructure/system/notificationKinds';
import { FakeNotificationCenter, InMemoryKeyValueStore } from './fakes';

const SEALED: FutureLetter = {
  id: 'letter-1',
  writtenAt: new Date('2026-12-15T19:30:00.000Z'),
  opensOn: new Date(2027, 11, 15),
  source: 'voice',
  text: 'Hello from December.',
  durationMs: 48_000,
  hasRecording: true,
  openedAt: null,
  replyIds: [],
  wishes: [],
  wishesRead: false,
};

describe('a letter as it is written down', () => {
  it('reads back exactly what was written, its day kept as a day', () => {
    const stored = toStoredLetter(SEALED);

    expect(stored.opensOn).toBe('2027-12-15');
    expect(fromStoredLetter(JSON.parse(JSON.stringify(stored)))).toEqual(SEALED);
  });

  it('keeps the moment it was opened', () => {
    const opened = { ...SEALED, openedAt: new Date('2027-12-15T08:00:00.000Z') };

    expect(fromStoredLetter(toStoredLetter(opened))).toEqual(opened);
  });

  it('keeps the entries that answer it', () => {
    const answered = { ...SEALED, openedAt: new Date('2027-12-15T08:00:00.000Z'), replyIds: ['entry-a', 'entry-b'] };

    expect(fromStoredLetter(JSON.parse(JSON.stringify(toStoredLetter(answered))))).toEqual(answered);
  });

  it('reads a letter written down before replies as answered by nothing', () => {
    const { replyIds, ...older } = toStoredLetter(SEALED);

    expect(replyIds).toEqual([]);
    expect(fromStoredLetter(older)).toEqual(SEALED);
  });

  it('keeps its wishes and what became of them', () => {
    const asked: FutureLetter = {
      ...SEALED,
      openedAt: new Date('2027-12-15T08:00:00.000Z'),
      wishes: [
        { id: 'w1', text: 'Finish the renovation', quote: 'finish the renovation', answer: 'cameTrue' },
        { id: 'w2', text: 'Quieter evenings', quote: null, answer: null },
        { id: 'w3', text: 'Draw', quote: 'draw', answer: 'skipped' },
      ],
      wishesRead: true,
    };

    expect(fromStoredLetter(JSON.parse(JSON.stringify(toStoredLetter(asked))))).toEqual(asked);
  });

  it('reads a letter written down before its wishes were asked about as not asked yet', () => {
    const { wishes, wishesRead, ...older } = toStoredLetter(SEALED);

    expect([wishes, wishesRead]).toEqual([[], false]);
    expect(fromStoredLetter(older)).toEqual(SEALED);
  });

  it('takes the list alone for a letter read, where nothing else says it was', () => {
    const { wishesRead, ...older } = toStoredLetter(SEALED);

    expect(wishesRead).toBe(false);
    expect(fromStoredLetter(older)?.wishesRead).toBe(true);
    expect(fromStoredLetter({ ...older, wishes: null })?.wishesRead).toBe(false);
  });

  it('keeps one added by hand to a letter not read yet, and the letter as not read', () => {
    const added: FutureLetter = {
      ...SEALED,
      openedAt: new Date('2027-12-15T08:00:00.000Z'),
      wishes: [{ id: 'w1', text: 'Quieter evenings', quote: null, answer: 'cameTrue' }],
    };

    expect(fromStoredLetter(JSON.parse(JSON.stringify(toStoredLetter(added))))).toEqual(added);
  });

  it.each([
    ['not a list', 'none'],
    ['an unknown answer', [{ id: 'w1', text: 'Draw', quote: null, answer: 'maybe' }]],
    ['a wish without its words', [{ id: 'w1', quote: null, answer: null }]],
  ])('keeps the letter when its wishes are %s, as if they were never asked about', (_label, wishes) => {
    expect(fromStoredLetter({ ...toStoredLetter(SEALED), wishes })).toEqual(SEALED);
  });

  it.each([
    ['replies that are not ids', { replyIds: ['entry-a', 3] }],
    ['an id that could name a path', { id: '../voices' }],
    ['a day that does not exist', { opensOn: '2027-06-31' }],
    ['a day in another shape', { opensOn: '15.12.2027' }],
    ['an unknown source', { source: 'video' }],
    ['a moment that is not one', { writtenAt: 'soon' }],
    ['a length that is not a number', { durationMs: '48' }],
  ])('reads a letter with %s as nothing', (_label, broken) => {
    expect(fromStoredLetter({ ...toStoredLetter(SEALED), ...broken })).toBeNull();
  });

  it('reads what is not a letter at all as nothing', () => {
    expect(fromStoredLetter(null)).toBeNull();
    expect(fromStoredLetter('letter')).toBeNull();
  });
});

describe('AsyncStorageFutureLetters', () => {
  it('has nothing on a first run', async () => {
    expect(await new AsyncStorageFutureLetters(new InMemoryKeyValueStore()).findAll()).toEqual([]);
  });

  it('keeps letters oldest first, a saved one replacing itself', async () => {
    const letters = new AsyncStorageFutureLetters(new InMemoryKeyValueStore());
    const newer = { ...SEALED, id: 'letter-2', writtenAt: new Date('2027-01-02T10:00:00.000Z') };
    const opened = { ...SEALED, openedAt: new Date('2027-12-15T08:00:00.000Z') };

    await letters.save(newer);
    await letters.save(SEALED);
    await letters.save(opened);

    expect(await letters.findAll()).toEqual([opened, newer]);
  });

  it('writes two letters saved at once without losing either', async () => {
    const letters = new AsyncStorageFutureLetters(new InMemoryKeyValueStore());

    await Promise.all([letters.save(SEALED), letters.save({ ...SEALED, id: 'letter-2' })]);

    expect((await letters.findAll()).map((letter) => letter.id).sort()).toEqual(['letter-1', 'letter-2']);
  });

  it('leaves no record once the last letter is deleted', async () => {
    const store = new InMemoryKeyValueStore();
    const letters = new AsyncStorageFutureLetters(store);

    await letters.save(SEALED);
    await letters.delete('letter-1');

    expect(await letters.findAll()).toEqual([]);
    expect(await store.getItem('vidlun.futureLetters')).toBeNull();
  });

  it('reads a record nothing can read as no letters, and skips a broken one among good ones', async () => {
    const store = new InMemoryKeyValueStore();

    await store.setItem('vidlun.futureLetters', '{');
    expect(await new AsyncStorageFutureLetters(store).findAll()).toEqual([]);

    await store.setItem('vidlun.futureLetters', JSON.stringify([toStoredLetter(SEALED), { id: 'broken' }]));
    expect(await new AsyncStorageFutureLetters(store).findAll()).toEqual([SEALED]);
  });
});

describe("a letter's morning notification", () => {
  const TEXT = { title: 'A letter from you', body: 'Written December 15, 2026.' };

  it('asks for one morning, replacing any letter morning asked for before', async () => {
    const center = new FakeNotificationCenter();
    const notice = new ExpoLetterNotice(center);

    await notice.schedule(new Date(2027, 5, 15, 10, 0), TEXT);
    const asked = await notice.schedule(new Date(2027, 11, 15, 10, 0), TEXT);

    expect(asked).toBe(true);
    expect(center.letters).toEqual([new Date(2027, 11, 15, 10, 0)]);
    expect(center.texts.at(-1)).toEqual(TEXT);
  });

  it('leaves the reminders and the affirmation alone', async () => {
    const center = new FakeNotificationCenter();

    center.pending = [new Date(2026, 11, 16, 21, 0)];
    center.affirmations = [new Date(2026, 11, 16, 9, 0)];
    await new ExpoLetterNotice(center).schedule(new Date(2027, 11, 15, 10, 0), TEXT);

    expect(center.pending).toHaveLength(1);
    expect(center.affirmations).toHaveLength(1);
  });

  it('asks for nothing where notifications are refused, and says so', async () => {
    const center = new FakeNotificationCenter();

    center.allows = false;

    expect(await new ExpoLetterNotice(center).schedule(new Date(2027, 11, 15, 10, 0), TEXT)).toBe(false);
    expect(center.letters).toEqual([]);
  });

  it('calls the morning off', async () => {
    const center = new FakeNotificationCenter();
    const notice = new ExpoLetterNotice(center);

    await notice.schedule(new Date(2027, 11, 15, 10, 0), TEXT);
    await notice.cancel();

    expect(center.letters).toEqual([]);
  });

  it("tells a letter's notification from the affirmation's and the reminders'", () => {
    expect(kindOf('letter-1797343977000')).toBe('letter');
    expect(kindOf('affirmation-1797343977000')).toBe('affirmation');
    expect(kindOf('affirmation')).toBe('affirmation');
    expect(kindOf('5F1E2B7C-random')).toBe('reminder');
  });

  it('opens the letter from a tap on its notification', () => {
    expect(opensOf({ opens: 'letter' })).toBe('letter');
    expect(opensOf({ opens: 'affirmation' })).toBe('affirmation');
    expect(opensOf({})).toBeNull();
    expect(opensOf(undefined)).toBeNull();
  });
});
