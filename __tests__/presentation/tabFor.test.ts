import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { whenPlansAsked, type CaptureStage, type TopicStage } from '@/presentation/hooks/useCaptureFlow';
import { tabFor } from '@/presentation/screens/tabFor';

function detail(from: 'idle' | 'history', backTo: TopicStage | null = null): CaptureStage {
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
  it('lights home on home and on every screen opened from it', () => {
    const topics = {
      kind: 'topics',
      weeksBack: 0,
      counts: null,
      earliest: null,
      entryDays: new Map<number, number | null>(),
    } as const;

    expect(tabFor({ kind: 'idle' })).toBe('home');
    expect(tabFor({ kind: 'stats', weeksBack: 0, view: null })).toBe('home');
    expect(tabFor(topics)).toBe('home');
    expect(tabFor({ kind: 'topic', tag: 'work', from: topics, page: null })).toBe('home');
    expect(tabFor({ kind: 'month', month: null, from: 'idle', voice: null, mood: null })).toBe('home');
  });

  it("lights the journal on an entry opened from it, and home on one opened from home's screens", () => {
    const topics = {
      kind: 'topics',
      weeksBack: 0,
      counts: null,
      earliest: null,
      entryDays: new Map<number, number | null>(),
    } as const;

    expect(tabFor(detail('history'))).toBe('journal');
    expect(tabFor(detail('idle'))).toBe('home');
    expect(tabFor(detail('idle', { kind: 'topic', tag: 'work', from: topics, page: null }))).toBe('home');
  });

  it('stays off the subscription, the documents opened from it, and speaking', () => {
    expect(tabFor(whenPlansAsked(1))).toBeNull();
    expect(tabFor({ kind: 'legal', doc: 'terms' })).toBeNull();
    expect(tabFor({ kind: 'recording', about: null })).toBeNull();
    expect(tabFor({ kind: 'processing' })).toBeNull();
  });
});
