import type { IRecordingLengths } from '../../domain/ports/IRecordingLengths';
import type { IKeyValueStore } from './IKeyValueStore';

// Renaming a key strands the data behind it; see ENTRY_KEY_PREFIX.
const KEY = 'vidlun.recordingLengths';

/**
 * Every length as one JSON object keyed by entry id, a few bytes an entry.
 * Anything stored that is not a positive number reads as not measured, so it
 * is simply measured again.
 */
export class AsyncStorageRecordingLengths implements IRecordingLengths {
  constructor(private readonly store: IKeyValueStore) {}

  async all(): Promise<ReadonlyMap<string, number>> {
    const lengths = new Map<string, number>();

    for (const [id, length] of Object.entries(await this.raw())) {
      if (typeof length === 'number' && Number.isFinite(length) && length > 0) {
        lengths.set(id, length);
      }
    }

    return lengths;
  }

  async replace(lengths: ReadonlyMap<string, number>): Promise<void> {
    if (lengths.size === 0) {
      await this.store.removeItem(KEY);
    } else {
      await this.store.setItem(KEY, JSON.stringify(Object.fromEntries(lengths)));
    }
  }

  clear(): Promise<void> {
    return this.store.removeItem(KEY);
  }

  private async raw(): Promise<Record<string, unknown>> {
    const text = await this.store.getItem(KEY);

    if (text === null) {
      return {};
    }

    try {
      const parsed: unknown = JSON.parse(text);

      return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
}
