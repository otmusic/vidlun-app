import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { whenPlansAsked, type CaptureStage, type TopicStage } from '@/presentation/hooks/useCaptureFlow';
import type { LettersStage } from '@/presentation/hooks/useLetterFlow';
import { tabFor } from '@/presentation/screens/tabFor';

function detail(from: 'idle' | 'history', backTo: TopicStage | LettersStage | null = null): CaptureStage {
  return {
    kind: 'detail',
    from,
    backTo,
    entry: MoodEntry.create({
      id: 'a',
      createdAt: new Date(2026, 11, 14, 9, 0),
      source: 'voice',
      rawTranscript: 'A long day.',
      cleanTranscript: 'A long day.',
      mood: null,
      confidence: Confidence.of(0.9),
      emotionIds: [],
    }),
    recordingUri: null,
    recordingKnown: false,
    speech: null,
    voice: null,
    found: null,
    playFromMs: null,
  };
}

describe('the tab bar', () => {
  it('lights home on home and on the month its card opens', () => {
    expect(tabFor({ kind: 'idle' })).toBe('home');
    expect(tabFor({ kind: 'month', month: null, from: 'idle', voice: null, mood: null })).toBe('home');
  });

  it('lights the statistics on their page and on every page opened from it', () => {
    const topics = {
      kind: 'topics',
      weeksBack: 0,
      counts: null,
      earliest: null,
      entryDays: new Map<number, number | null>(),
    } as const;

    expect(tabFor({ kind: 'stats', weeksBack: 0, view: null })).toBe('stats');
    expect(tabFor(topics)).toBe('stats');
    expect(tabFor({ kind: 'topic', tag: 'work', from: topics, page: null, chosen: null, allShown: false })).toBe('stats');
    expect(tabFor({ kind: 'months', months: null })).toBe('stats');
    expect(tabFor({ kind: 'month', month: null, from: 'months', voice: null, mood: null })).toBe('stats');
  });

  it("lights a topic's page opened from home's month as home", () => {
    const month = { kind: 'month', month: null, from: 'idle', voice: null, mood: null } as const;

    expect(tabFor({ kind: 'topic', tag: 'work', from: month, page: null, chosen: null, allShown: false })).toBe('home');
  });

  it('lights the tab of the page an entry goes back to', () => {
    const topics = {
      kind: 'topics',
      weeksBack: 0,
      counts: null,
      earliest: null,
      entryDays: new Map<number, number | null>(),
    } as const;

    expect(tabFor(detail('history'))).toBe('journal');
    expect(tabFor(detail('idle'))).toBe('home');
    expect(tabFor(detail('idle', { kind: 'topic', tag: 'work', from: topics, page: null, chosen: null, allShown: false }))).toBe('stats');
  });

  it('lights the tab a letter to oneself was opened from', () => {
    const letter = {
      id: 'l',
      writtenAt: new Date(2025, 11, 15, 21, 0),
      opensOn: new Date(2026, 11, 15),
      source: 'voice',
      text: 'Hello.',
      durationMs: 48_000,
      hasRecording: true,
      openedAt: new Date(2026, 11, 15, 10, 0),
      replyIds: [],
      wishes: [],
      wishesRead: false,
    } as const;
    const opened = {
      kind: 'letter',
      letter,
      firstTime: true,
      recordingUri: null,
      speech: null,
      step: 'letter',
      nextChoice: null,
      heard: false,
    } as const;

    expect(tabFor({ ...opened, from: 'idle' })).toBe('home');
    expect(tabFor({ ...opened, from: 'settings' })).toBe('me');
    // "My letters" is behind "Me", and so is a letter opened from it.
    expect(tabFor({ kind: 'letters' })).toBe('me');
    expect(tabFor({ kind: 'moodColours' })).toBe('me');
    expect(tabFor({ ...opened, from: 'letters' })).toBe('me');
    // The pages after it are the same letter's.
    expect(tabFor({ ...opened, from: 'idle', step: 'reply' })).toBe('home');
    expect(tabFor({ ...opened, from: 'letters', step: 'reply' })).toBe('me');
    expect(tabFor({ ...opened, from: 'settings', step: 'next' })).toBe('me');
    // Answering it is speaking or typing an entry: no bar, as for any other.
    expect(tabFor({ kind: 'recording', about: null, reply: { ...opened, from: 'idle' } })).toBeNull();
    expect(tabFor({ kind: 'writing', about: null, reply: { ...opened, from: 'idle' } })).toBeNull();
    // A reply opened from "My letters" lights the same tab.
    expect(tabFor(detail('idle', { kind: 'letters' }))).toBe('me');
  });

  it('stays off while a letter is spoken, typed or sealed', () => {
    const choice = { opensOn: new Date(2026, 11, 15), delay: 'year' } as const;

    expect(tabFor({ kind: 'letterRecording', choice, after: null })).toBeNull();
    expect(tabFor({ kind: 'letterWriting', choice, after: null })).toBeNull();
    expect(tabFor({ kind: 'letterSealed', opensOn: choice.opensOn, durationMs: null, letter: null })).toBeNull();
  });

  it('stays off the subscription, the documents opened from it, and speaking', () => {
    expect(tabFor(whenPlansAsked(1))).toBeNull();
    expect(tabFor({ kind: 'legal', doc: 'terms' })).toBeNull();
    expect(tabFor({ kind: 'recording', about: null })).toBeNull();
    expect(tabFor({ kind: 'processing' })).toBeNull();
  });
});
