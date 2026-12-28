import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import type {
  CaptureStage,
  MonthStage,
  StatsStage,
  TopicStage,
  TopicsStage,
  TurnStage,
} from '@/presentation/hooks/useCaptureFlow';
import { backKeyOf, drawnOf, nextStack, screenKeyOf } from '@/presentation/screens/screenStack';

function entry(id: string): MoodEntry {
  return MoodEntry.create({
    id,
    createdAt: new Date(2026, 10, 24, 21, 0),
    source: 'voice',
    rawTranscript: 'A long day.',
    cleanTranscript: 'A long day.',
    mood: null,
    confidence: Confidence.of(0.9),
    emotionIds: [],
  });
}

function detail(
  id: string,
  from: 'idle' | 'history' = 'history',
  backTo: MonthStage | TopicStage | StatsStage | null = null,
): Extract<CaptureStage, { kind: 'detail' }> {
  return {
    kind: 'detail',
    from,
    backTo,
    entry: entry(id),
    recordingUri: null,
    recordingKnown: false,
    speech: null,
    voice: null,
    found: null,
    playFromMs: null,
  };
}

const HISTORY: CaptureStage = { kind: 'history' };
const HOME: CaptureStage = { kind: 'idle' };

function keys(stack: readonly CaptureStage[]): readonly string[] {
  return stack.map(screenKeyOf);
}

describe('the screens kept under the one on top', () => {
  it('keeps the journal under an entry opened from it', () => {
    expect(keys(nextStack([HISTORY], detail('a')))).toEqual(['history', 'detail:a']);
  });

  it('comes back to the journal kept under, not a new one', () => {
    const open = nextStack([HISTORY], detail('a'));
    const back = nextStack(open, { kind: 'history' });

    expect(keys(back)).toEqual(['history']);
  });

  it('updates the screen on top in place as its data lands', () => {
    const open = nextStack([HISTORY], detail('a'));
    const landed = { ...detail('a'), recordingKnown: true };

    expect(nextStack(open, landed)).toEqual([HISTORY, landed]);
  });

  it('keeps home under the screens whose way back is home', () => {
    expect(keys(nextStack([HOME], { kind: 'writing', about: null }))).toEqual(['idle', 'writing']);
    expect(keys(nextStack([HOME], detail('a', 'idle')))).toEqual(['idle', 'detail:a']);
  });

  it('keeps "Me" under the mood colours, to go back to where their row is', () => {
    const stack = nextStack([{ kind: 'settings' }], { kind: 'moodColours' });

    expect(keys(stack)).toEqual(['settings', 'moodColours']);
    expect(backKeyOf({ kind: 'moodColours' })).toBe('settings');
    expect(keys(nextStack(stack, { kind: 'settings' }))).toEqual(['settings']);
  });

  it('keeps home under a letter opened from it, and nothing under one opened in "Me"', () => {
    const letter = {
      id: 'l',
      writtenAt: new Date(2025, 11, 15, 21, 0),
      opensOn: new Date(2026, 11, 15),
      source: 'text',
      text: 'Hello.',
      durationMs: null,
      hasRecording: false,
      openedAt: new Date(2026, 11, 15, 10, 0),
      replyIds: [],
      wishes: [],
      wishesRead: false,
    } as const;
    const opened = {
      kind: 'letter',
      letter,
      firstTime: false,
      recordingUri: null,
      speech: null,
      step: 'letter',
      nextChoice: null,
      heard: true,
    } as const;

    expect(keys(nextStack([HOME], { ...opened, from: 'idle' }))).toEqual(['idle', 'letter']);
    expect(keys(nextStack([{ kind: 'settings' }], { ...opened, from: 'settings' }))).toEqual(['letter']);
    // "My letters" stays under a letter opened from it, scrolled where it was.
    expect(keys(nextStack([{ kind: 'letters' }], { ...opened, from: 'letters' }))).toEqual(['letters', 'letter']);
    // A reply begun from it does not keep the letter under the take: its voice would go on.
    const reply = { ...opened, from: 'idle' } as const;

    expect(keys(nextStack([HOME, reply], { kind: 'recording', about: null, reply }))).toEqual(['recording']);
    expect(keys(nextStack([HOME, reply], { kind: 'writing', about: null, reply }))).toEqual(['writing']);

    // The page after the letter has the letter under it, to go back to as it was left.
    const onward = { ...reply, step: 'reply' } as const;
    const stack = nextStack([HOME, reply], onward);

    expect(keys(stack)).toEqual(['idle', 'letter', 'letterReply']);
    expect(backKeyOf(onward)).toBe('letter');
    expect(keys(nextStack(stack, reply))).toEqual(['idle', 'letter']);
    // What is begun there goes back there.
    expect(keys(nextStack(stack, { kind: 'writing', about: null, reply: onward }))).toEqual(['writing']);
    expect(backKeyOf({ kind: 'writing', about: null, reply: onward })).toBe('letterReply');

    // The next letter is a page further, with both under it and the letter still drawn.
    const next = { ...onward, step: 'next' } as const;
    const whole = nextStack(stack, next);

    expect(keys(whole)).toEqual(['idle', 'letter', 'letterReply', 'letterNext']);
    expect(keys(drawnOf(whole))).toEqual(['letter', 'letterReply', 'letterNext']);
    expect(backKeyOf(next)).toBe('letterReply');
    expect(keys(nextStack(whole, onward))).toEqual(['idle', 'letter', 'letterReply']);
    // Out of the letter from its last page.
    expect(keys(nextStack(whole, HOME))).toEqual(['idle']);
  });

  it('draws the top screen and the one under it', () => {
    expect(drawnOf([])).toEqual([]);
    expect(drawnOf([HOME])).toEqual([HOME]);
    expect(keys(drawnOf([HOME, HISTORY, detail('a')]))).toEqual(['history', 'detail:a']);
  });

  it('starts again when a screen is opened that does not go back to the top one', () => {
    expect(keys(nextStack([HISTORY], { kind: 'settings' }))).toEqual(['settings']);
    // An entry opened from home has home as its way back, not the journal.
    expect(keys(nextStack([HISTORY], detail('a', 'idle')))).toEqual(['detail:a']);
  });

  it('keeps nothing under a screen opened from one that plays', () => {
    const month: MonthStage = { kind: 'month', month: null, from: 'idle', voice: null, mood: null };
    const fromMonth = detail('a', 'history', month);

    expect(keys(nextStack([month], fromMonth))).toEqual(['detail:a']);
  });

  it('opens the statistics afresh, as a tab, with nothing under them to swipe back to', () => {
    const week: CaptureStage = { kind: 'stats', weeksBack: 0, view: null };

    expect(backKeyOf(week)).toBeNull();
    expect(keys(nextStack([HOME], week))).toEqual(['stats']);
  });

  it('keeps the months under a month opened from them', () => {
    let stack: readonly CaptureStage[] = [HOME];

    stack = nextStack(stack, { kind: 'stats', weeksBack: 0, view: null });
    stack = nextStack(stack, { kind: 'months', months: null });
    stack = nextStack(stack, { kind: 'month', month: null, from: 'months', voice: null, mood: null });

    expect(keys(stack)).toEqual(['stats', 'months', 'month']);
  });
});

describe('the card while its answer is written', () => {
  const answered: TurnStage = {
    kind: 'turn',
    step: 'mood',
    spoken: { text: 'A long day.', confidence: entry('a').confidence },
    chosen: ['bad.tired'],
    draft: entry('a'),
    nearby: [],
    holding: false,
    unheard: false,
    together: false,
    mood: 3,
    droppedTopics: [],
    addedTopics: [],
    namedAlone: null,
  };
  const saving: CaptureStage = { kind: 'saving', proposed: entry('a'), draft: entry('a'), declined: false };
  const saved: CaptureStage = { kind: 'saved', streakDays: 1, offersGrounding: false, unheard: false };

  it('keeps the answered card on screen until "saved" replaces it', () => {
    const writing = nextStack(nextStack([answered], saving), { kind: 'processing' });

    expect(writing).toEqual([answered]);
    expect(keys(nextStack(writing, saved))).toEqual(['saved']);
  });

  it('keeps the plain card on screen while it is written again', () => {
    const plain: CaptureStage = { kind: 'reflecting', proposed: entry('a'), draft: entry('a') };

    expect(nextStack([plain], { kind: 'processing' })).toEqual([plain]);
  });

  it('still shows the processing screen once a take is stopped', () => {
    expect(keys(nextStack([{ kind: 'recording', about: null }], { kind: 'processing' }))).toEqual(['processing']);
  });
});

describe('where a screen goes back to', () => {
  it('names the screen the back button and the swipe go to', () => {
    expect(backKeyOf({ kind: 'writing', about: null })).toBe('idle');
    expect(backKeyOf(detail('a', 'history'))).toBe('history');
    expect(backKeyOf(detail('a', 'idle'))).toBe('idle');
    expect(backKeyOf({ kind: 'history' })).toBeNull();
  });

  it('keeps the week under "Your topics", which goes back to it', () => {
    const week: CaptureStage = { kind: 'stats', weeksBack: 0, view: null };
    const topics: CaptureStage = {
      kind: 'topics',
      weeksBack: 0,
      counts: null,
      earliest: null,
      entryDays: new Map<number, number | null>(),
    };

    expect(backKeyOf(topics)).toBe('stats');
    expect(keys(nextStack([week], topics))).toEqual(['stats', 'topics']);
  });

  it('keeps "Your topics" under a topic\'s page, and the page under an entry opened from it', () => {
    const week: CaptureStage = { kind: 'stats', weeksBack: 0, view: null };
    const topics: TopicsStage = {
      kind: 'topics',
      weeksBack: 0,
      counts: null,
      earliest: null,
      entryDays: new Map<number, number | null>(),
    };
    const topic: TopicStage = { kind: 'topic', tag: 'work', from: topics, page: null, chosen: null, allShown: false };
    const card = detail('a', 'idle', topic);

    expect(backKeyOf(topic)).toBe('topics');
    expect(backKeyOf(card)).toBe('topic');
    expect(keys(nextStack([week, topics], topic))).toEqual(['stats', 'topics', 'topic']);
    expect(keys(nextStack([week, topics, topic], card))).toEqual(['stats', 'topics', 'topic', 'detail:a']);
    expect(keys(nextStack([week, topics, topic], topics))).toEqual(['stats', 'topics']);
  });

  it('takes a topic opened from a month back to that month', () => {
    const month: MonthStage = { kind: 'month', month: null, from: 'months', voice: null, mood: null };
    const topic: TopicStage = { kind: 'topic', tag: 'work', from: month, page: null, chosen: null, allShown: false };

    expect(backKeyOf(topic)).toBe('month');
    // The month plays its own voice, so nothing is kept under the page opened from it.
    expect(keys(nextStack([month], topic))).toEqual(['topic']);
  });

  it('keeps the week under an entry chosen on its chart', () => {
    const week: StatsStage = { kind: 'stats', weeksBack: 1, view: null };
    const card = detail('a', 'idle', week);

    expect(backKeyOf(card)).toBe('stats');
    expect(keys(nextStack([week], card))).toEqual(['stats', 'detail:a']);
  });
});
