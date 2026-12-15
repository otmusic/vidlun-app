import type { FutureLetter } from '@/domain/entities/FutureLetter';
import type { IFutureLetters } from '@/domain/ports/IFutureLetters';
import type { ILetterNotice } from '@/domain/ports/ILetterNotice';
import type { IRecordingStore } from '@/domain/ports/IRecordingStore';
import type { VoiceCue } from '@/domain/value-objects/VoiceCue';
import type { MoodEntry } from '@/domain/entities/MoodEntry';
import type { AudioRecording } from '@/domain/ports/IAudioRecorder';
import type { IClock } from '@/domain/ports/IClock';
import type { IIdGenerator } from '@/domain/ports/IIdGenerator';
import type { INarrativeGenerator } from '@/domain/ports/INarrativeGenerator';
import type { IReflectionAnalyzer, ReflectionProposal } from '@/domain/ports/IReflectionAnalyzer';
import type {
  DisagreementRecord,
  EntryRecords,
  EntryRevisionRecord,
  IRevisionLog,
} from '@/domain/ports/IRevisionLog';
import type { ITranscriptionService, TranscriptionResult } from '@/domain/ports/ITranscriptionService';

export const RECORDING: AudioRecording = { uri: 'file:///take.m4a', durationMs: 4200 };

export class FixedClock implements IClock {
  constructor(private current: Date) {}

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(moment: Date): void {
    this.current = moment;
  }
}

export class SequentialIdGenerator implements IIdGenerator {
  private issued = 0;

  next(): string {
    this.issued += 1;

    return `entry-${this.issued}`;
  }
}

export class StubTranscriptionService implements ITranscriptionService {
  readonly received: AudioRecording[] = [];

  constructor(private readonly result: TranscriptionResult) {}

  prepared = 0;

  prepare(): Promise<void> {
    this.prepared += 1;

    return Promise.resolve();
  }

  released = 0;

  release(): Promise<void> {
    this.released += 1;

    return Promise.resolve();
  }

  transcribe(recording: AudioRecording): Promise<TranscriptionResult> {
    this.received.push(recording);

    return Promise.resolve(this.result);
  }
}

export class StubReflectionAnalyzer implements IReflectionAnalyzer {
  readonly received: string[] = [];
  /** The voice each call was given, in order; null where there was none. */
  readonly voices: (VoiceCue | null)[] = [];

  constructor(private readonly proposal: ReflectionProposal) {}

  analyze(transcript: string, voice: VoiceCue | null = null): Promise<ReflectionProposal> {
    this.received.push(transcript);
    this.voices.push(voice);

    return Promise.resolve(this.proposal);
  }
}

export class StubNarrativeGenerator implements INarrativeGenerator {
  readonly calls: (readonly MoodEntry[])[] = [];
  readonly voices: (ReadonlyMap<string, VoiceCue> | undefined)[] = [];

  constructor(private readonly narrative = 'Calmer mornings, tense evenings.') {}

  generate(entries: readonly MoodEntry[], voices?: ReadonlyMap<string, VoiceCue>): Promise<string> {
    this.calls.push(entries);
    this.voices.push(voices);

    return Promise.resolve(this.narrative);
  }
}

export class RecordingRevisionLog implements IRevisionLog {
  readonly records: EntryRevisionRecord[] = [];
  readonly disagreements: DisagreementRecord[] = [];
  readonly forgotten: string[] = [];

  record(revision: EntryRevisionRecord): Promise<void> {
    this.records.push(revision);

    return Promise.resolve();
  }

  disagree(disagreement: DisagreementRecord): Promise<void> {
    this.disagreements.push(disagreement);

    return Promise.resolve();
  }

  recordsOf(entryId: string): Promise<EntryRecords> {
    return Promise.resolve({
      revisions: this.records.filter((record) => record.entryId === entryId),
      disagreements: this.disagreements.filter((record) => record.entryId === entryId),
    });
  }

  forget(entryId: string): Promise<void> {
    this.forgotten.push(entryId);

    for (const kept of [this.records, this.disagreements]) {
      for (let i = kept.length - 1; i >= 0; i -= 1) {
        if (kept[i]?.entryId === entryId) {
          kept.splice(i, 1);
        }
      }
    }

    return Promise.resolve();
  }
}

export function proposal(overrides: Partial<ReflectionProposal> = {}): ReflectionProposal {
  return {
    cleanTranscript: 'Finished three tasks, happy, but very tired.',
    mood: 4,
    emotionIds: [],
    nearbyEmotionIds: [],
    contextTags: [],
    safetyFlag: 'none',
    ...overrides,
  };
}

export class InMemoryRecordingStore implements IRecordingStore {
  readonly kept = new Map<string, string>();
  readonly discarded: string[] = [];
  sweptBefore: Date | null = null;
  failOnKeep = false;

  keep(entryId: string, sourceUri: string): Promise<void> {
    if (this.failOnKeep) {
      return Promise.reject(new Error('no space'));
    }

    this.kept.set(entryId, sourceUri);

    return Promise.resolve();
  }

  discard(entryId: string): Promise<void> {
    this.discarded.push(entryId);
    this.kept.delete(entryId);

    return Promise.resolve();
  }

  discardBefore(cutoff: Date): Promise<void> {
    this.sweptBefore = cutoff;

    return Promise.resolve();
  }

  /** Voices set aside while a deletion could be undone, by their held uri. */
  readonly held = new Map<string, string>();
  readonly released: string[] = [];

  setAside(entryId: string): Promise<string | null> {
    const uri = this.kept.get(entryId);

    if (uri === undefined) {
      return Promise.resolve(null);
    }

    const heldUri = `file:///cache/held-voices/${entryId}`;

    this.kept.delete(entryId);
    this.held.set(heldUri, uri);

    return Promise.resolve(heldUri);
  }

  release(heldUri: string): Promise<void> {
    this.released.push(heldUri);
    this.held.delete(heldUri);

    return Promise.resolve();
  }

  find(entryId: string): Promise<string | null> {
    return Promise.resolve(this.kept.get(entryId) ?? null);
  }

  withAudio(): Promise<ReadonlySet<string>> {
    return Promise.resolve(new Set(this.kept.keys()));
  }

  compacted = 0;

  compact(): Promise<void> {
    this.compacted += 1;

    return Promise.resolve();
  }
}

/** The letters to one's future self, kept in a list. */
export class InMemoryFutureLetters implements IFutureLetters {
  readonly all = new Map<string, FutureLetter>();

  findAll(): Promise<readonly FutureLetter[]> {
    return Promise.resolve([...this.all.values()]);
  }

  save(letter: FutureLetter): Promise<void> {
    this.all.set(letter.id, letter);

    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.all.delete(id);

    return Promise.resolve();
  }
}

/** Notes each morning asked for and each cancel; answers as the person did. */
export class FakeLetterNotice implements ILetterNotice {
  readonly scheduled: { readonly at: Date; readonly title: string; readonly body: string }[] = [];
  cancelled = 0;
  granted = true;

  schedule(at: Date, text: { readonly title: string; readonly body: string }): Promise<boolean> {
    if (!this.granted) {
      return Promise.resolve(false);
    }

    this.scheduled.push({ at, ...text });

    return Promise.resolve(true);
  }

  cancel(): Promise<void> {
    this.cancelled += 1;

    return Promise.resolve();
  }
}
