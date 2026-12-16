import type { MonthSummary } from '@/application/use-cases/GetMonthSummary';
import { MoodEntry } from '@/domain/entities/MoodEntry';
import { Confidence } from '@/domain/value-objects/Confidence';
import { withMonth, type CaptureStage, type MonthStage, type TopicStage } from '@/presentation/hooks/useCaptureFlow';

const OCTOBER = new Date(2026, 9, 1);

function summary(narrative: string | null, monthStart = OCTOBER): MonthSummary {
  return { monthStart, entryCount: 18, narrative, hasEnough: true };
}

const october: MonthStage = { kind: 'month', month: summary(null), from: 'months', voice: null, mood: null };
const written = summary('October began quietly.');
const write = (stage: MonthStage): MonthStage => ({ ...stage, month: written });

function narrativeOf(stage: CaptureStage | MonthStage | null): string | null {
  return stage !== null && stage.kind === 'month' ? (stage.month?.narrative ?? null) : null;
}

describe('the month read while it is away', () => {
  it('lands on the month on screen', () => {
    expect(narrativeOf(withMonth(october, OCTOBER, write))).toBe('October began quietly.');
  });

  it('lands on the month held under the topic of the month, for coming back to', () => {
    const topic: TopicStage = { kind: 'topic', tag: 'work', from: october, page: null, chosen: null, allShown: false };
    const after = withMonth(topic, OCTOBER, write);

    expect(after.kind === 'topic' ? narrativeOf(after.from) : null).toBe('October began quietly.');
  });

  it('lands on the month under an entry opened from its topic', () => {
    const topic: TopicStage = { kind: 'topic', tag: 'work', from: october, page: null, chosen: null, allShown: false };
    const card: CaptureStage = {
      kind: 'detail',
      from: 'idle',
      backTo: topic,
      entry: MoodEntry.create({
        id: 'a',
        createdAt: new Date(2026, 9, 13, 21, 0),
        source: 'text',
        rawTranscript: 'A long day.',
        cleanTranscript: 'A long day.',
        mood: null,
        confidence: Confidence.of(1),
      }),
      recordingUri: null,
      recordingKnown: false,
      speech: null,
      voice: null,
      found: null,
      playFromMs: null,
    };
    const after = withMonth(card, OCTOBER, write);
    const under = after.kind === 'detail' && after.backTo?.kind === 'topic' ? after.backTo.from : null;

    expect(narrativeOf(under)).toBe('October began quietly.');
  });

  it('leaves another month, and every other screen, as it was', () => {
    const november = new Date(2026, 10, 1);

    expect(withMonth(october, november, write)).toBe(october);
    expect(withMonth({ kind: 'idle' }, OCTOBER, write)).toEqual({ kind: 'idle' });
  });
});
