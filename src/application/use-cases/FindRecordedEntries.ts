import type { IRecordingLengths } from '../../domain/ports/IRecordingLengths';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';
import type { IVoiceMontage } from '../../domain/ports/IVoiceMontage';

/**
 * Which entries still have their audio, for the journal's cards to say so
 * (owner's word, 2026-10-13), and how long each recording runs, shown beside
 * the microphone (owner's word, 2026-12-09).
 *
 * Read from the files rather than from `source`: a voice entry loses its audio
 * when recordings are switched off, or never kept it while they were off,
 * and a card that promised a voice the entry no longer has would be wrong.
 * A length is measured once and remembered; one that cannot be measured now
 * (no voice module, or the file is being compacted) is null and is tried
 * again next time.
 */
export class FindRecordedEntries {
  constructor(
    private readonly recordings: IRecordingStore,
    private readonly measure: Pick<IVoiceMontage, 'lengths'>,
    private readonly lengths: IRecordingLengths,
  ) {}

  /** Each entry with its audio kept, and how long it runs in milliseconds. */
  async execute(): Promise<ReadonlyMap<string, number | null>> {
    const ids = [...(await this.recordings.withAudio())];
    const known = await this.lengths.all();
    const measured = await this.measured(ids.filter((id) => !known.has(id)));
    const kept = new Map<string, number>();

    for (const id of ids) {
      const length = known.get(id) ?? measured.get(id);

      if (length !== undefined) {
        kept.set(id, length);
      }
    }

    // Written only when something changed: a length learned, or a voice gone.
    if (measured.size > 0 || kept.size !== known.size) {
      await this.lengths.replace(kept);
    }

    return new Map(ids.map((id) => [id, kept.get(id) ?? null]));
  }

  private async measured(ids: readonly string[]): Promise<ReadonlyMap<string, number>> {
    const result = new Map<string, number>();

    if (ids.length === 0) {
      return result;
    }

    const found: [string, string][] = [];

    for (const id of ids) {
      const uri = await this.recordings.find(id);

      if (uri !== null) {
        found.push([id, uri]);
      }
    }

    try {
      const lengths = await this.measure.lengths(found.map(([, uri]) => uri));

      found.forEach(([id], at) => {
        const length = lengths?.[at];

        if (typeof length === 'number' && length > 0) {
          result.set(id, length);
        }
      });
    } catch {
      // A length is worth showing, never worth losing the microphone icons over.
    }

    return result;
  }
}
