import { AddLetterWish } from '@/application/use-cases/AddLetterWish';
import { AnswerLetterWish } from '@/application/use-cases/AnswerLetterWish';
import { FindLetterWishes } from '@/application/use-cases/FindLetterWishes';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import { LETTER_WISH_MAX, LETTER_WISHES_MAX } from '@/domain/entities/LetterWish';
import { AnalysisRefusedError, AnalyzerUnreachableError } from '@/domain/errors/AnalysisErrors';
import {
  EmptyLetterWishError,
  LetterNotFoundError,
  LetterStillSealedError,
  LetterWishNotFoundError,
} from '@/domain/errors/LetterErrors';
import type { FoundWish, IWishFinder } from '@/domain/ports/IWishFinder';
import { InMemoryFutureLetters, SequentialIdGenerator } from './fakes';

const TEXT = 'This year I want to finish the renovation, see Mom more often and go to the mountains.';

const FOUND: readonly FoundWish[] = [
  { text: 'Finish the renovation', quote: 'I want to finish the renovation' },
  { text: 'See Mom more often', quote: 'see Mom more often' },
];

/** Answers with what it was given, or fails with it; notes what it was asked to read. */
class FakeWishFinderPort implements IWishFinder {
  readonly read: string[] = [];
  meanwhile: () => Promise<void> = () => Promise.resolve();

  constructor(public answer: readonly FoundWish[] | Error = FOUND) {}

  async find(letter: string): Promise<readonly FoundWish[]> {
    this.read.push(letter);
    await this.meanwhile();

    if (this.answer instanceof Error) {
      throw this.answer;
    }

    return this.answer;
  }
}

function opened(overrides: Partial<FutureLetter> = {}): FutureLetter {
  return {
    id: 'letter-1',
    writtenAt: new Date(2025, 11, 15, 21, 30),
    opensOn: new Date(2026, 11, 15),
    source: 'voice',
    text: TEXT,
    durationMs: 48_000,
    hasRecording: true,
    openedAt: new Date(2026, 11, 15, 10, 0),
    replyIds: [],
    wishes: [],
    wishesRead: false,
    ...overrides,
  };
}

async function shelf(letter: FutureLetter = opened(), finder = new FakeWishFinderPort()) {
  const letters = new InMemoryFutureLetters();
  const ids = new SequentialIdGenerator();

  await letters.save(letter);

  return {
    letters,
    finder,
    find: new FindLetterWishes(letters, finder, ids),
    answer: new AnswerLetterWish(letters),
    add: new AddLetterWish(letters, ids),
    kept: () => letters.all.get('letter-1')?.wishes,
  };
}

describe('finding what a letter wished for', () => {
  it('keeps each wish with the letter\'s own words, nothing answered yet', async () => {
    const { find, kept } = await shelf();
    const wishes = await find.execute('letter-1');

    expect(wishes).toEqual([
      { id: 'entry-1', text: 'Finish the renovation', quote: 'I want to finish the renovation', answer: null },
      { id: 'entry-2', text: 'See Mom more often', quote: 'see Mom more often', answer: null },
    ]);
    expect(kept()).toEqual(wishes);
  });

  it('reads a letter once: the second time it is asked, nobody is', async () => {
    const { find, finder } = await shelf();
    const first = await find.execute('letter-1');

    expect(await find.execute('letter-1')).toEqual(first);
    expect(finder.read).toEqual([TEXT]);
  });

  it('drops a wish the letter does not say, one without a title and one said twice', async () => {
    const { find } = await shelf(
      opened(),
      new FakeWishFinderPort([
        { text: 'Learn the piano', quote: 'I want to learn the piano' },
        { text: '  ', quote: 'see Mom more often' },
        { text: 'See  Mom more often ', quote: 'see Mom more often' },
        { text: 'see mom more often', quote: 'more often' },
      ]),
    );

    expect((await find.execute('letter-1')).map((wish) => wish.text)).toEqual(['See Mom more often']);
  });

  it('asks about no more than a handful', async () => {
    const { find } = await shelf(
      opened(),
      new FakeWishFinderPort(
        Array.from({ length: LETTER_WISHES_MAX + 3 }, (_, at) => ({ text: `Wish ${String(at)}`, quote: 'more often' })),
      ),
    );

    expect(await find.execute('letter-1')).toHaveLength(LETTER_WISHES_MAX);
  });

  it('remembers that a letter wished for nothing', async () => {
    const { find, finder, kept } = await shelf(opened(), new FakeWishFinderPort([]));

    expect(await find.execute('letter-1')).toEqual([]);
    expect(kept()).toEqual([]);
    await find.execute('letter-1');
    expect(finder.read).toHaveLength(1);
  });

  it('takes a letter the model would not read as one with nothing to ask about', async () => {
    const { find, kept } = await shelf(opened(), new FakeWishFinderPort(new AnalysisRefusedError('no')));

    expect(await find.execute('letter-1')).toEqual([]);
    expect(kept()).toEqual([]);
  });

  it('leaves the letter unread when there is no way to the model, to be asked again', async () => {
    const { find, finder, kept, letters } = await shelf(
      opened(),
      new FakeWishFinderPort(new AnalyzerUnreachableError('offline')),
    );

    await expect(find.execute('letter-1')).rejects.toBeInstanceOf(AnalyzerUnreachableError);
    expect(kept()).toEqual([]);
    expect(letters.all.get('letter-1')?.wishesRead).toBe(false);

    finder.answer = FOUND;
    expect(await find.execute('letter-1')).toHaveLength(2);
  });

  it('sends nothing of a letter that has only its voice', async () => {
    const { find, finder } = await shelf(opened({ text: '  ' }));

    expect(await find.execute('letter-1')).toEqual([]);
    expect(finder.read).toEqual([]);
  });

  it('never reads a sealed letter, or one that is not there', async () => {
    const { find, finder } = await shelf(opened({ openedAt: null }));

    await expect(find.execute('letter-1')).rejects.toBeInstanceOf(LetterStillSealedError);
    await expect(find.execute('letter-2')).rejects.toBeInstanceOf(LetterNotFoundError);
    expect(finder.read).toEqual([]);
  });

  it('keeps a reply tied to the letter while it was being read', async () => {
    const { find, finder, letters } = await shelf();

    finder.meanwhile = () => letters.save(opened({ replyIds: ['entry-a'] }));
    await find.execute('letter-1');

    expect(letters.all.get('letter-1')?.replyIds).toEqual(['entry-a']);
  });

  it('puts what it found before a wish added by hand meanwhile, answered or not', async () => {
    const { find, finder, add, answer, kept } = await shelf();

    finder.meanwhile = async () => {
      const wish = await add.execute('letter-1', 'Quieter evenings');

      await answer.execute('letter-1', wish.id, 'cameTrue');
    };
    await find.execute('letter-1');

    expect(kept()?.map((wish) => [wish.text, wish.answer])).toEqual([
      ['Finish the renovation', null],
      ['See Mom more often', null],
      ['Quieter evenings', 'cameTrue'],
    ]);
  });

  it('still reads a letter whose only wish was added by hand, and does not ask about that one twice', async () => {
    const { find, finder, add, kept } = await shelf();

    await add.execute('letter-1', 'see mom more often');
    await find.execute('letter-1');

    expect(finder.read).toHaveLength(1);
    expect(kept()?.map((wish) => wish.text)).toEqual(['Finish the renovation', 'see mom more often']);
  });

  it('does not bring back a letter deleted while it was being read', async () => {
    const { find, finder, letters } = await shelf();

    finder.meanwhile = () => letters.delete('letter-1');

    await expect(find.execute('letter-1')).rejects.toBeInstanceOf(LetterNotFoundError);
    expect(letters.all.size).toBe(0);
  });
});

describe('answering a wish', () => {
  it('writes the answer beside its wish and leaves the others alone', async () => {
    const { find, answer, kept } = await shelf();

    await find.execute('letter-1');
    await answer.execute('letter-1', 'entry-2', 'partly');
    expect(kept()?.map((wish) => wish.answer)).toEqual([null, 'partly']);

    await answer.execute('letter-1', 'entry-2', 'skipped');
    expect(kept()?.map((wish) => wish.answer)).toEqual([null, 'skipped']);
  });

  it('refuses a wish the letter does not have', async () => {
    const { answer } = await shelf();

    await expect(answer.execute('letter-1', 'entry-9', 'cameTrue')).rejects.toBeInstanceOf(LetterWishNotFoundError);
  });
});

describe('adding a wish by hand', () => {
  it('puts it last, in the person\'s words and with no quote', async () => {
    const { find, add, kept } = await shelf();

    await find.execute('letter-1');

    const wish = await add.execute('letter-1', '  Quieter   evenings ');

    expect(wish).toEqual({ id: 'entry-3', text: 'Quieter evenings', quote: null, answer: null });
    expect(kept()?.at(-1)).toEqual(wish);
  });

  it('refuses one without words, and holds a long one to a line or two', async () => {
    const { add } = await shelf(opened({ wishesRead: true }));

    await expect(add.execute('letter-1', '   ')).rejects.toBeInstanceOf(EmptyLetterWishError);
    expect((await add.execute('letter-1', 'a'.repeat(LETTER_WISH_MAX + 20))).text).toHaveLength(LETTER_WISH_MAX);
  });
});
