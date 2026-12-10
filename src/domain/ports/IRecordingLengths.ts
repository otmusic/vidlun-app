/**
 * How long each kept recording runs, in milliseconds, by entry id. Measured
 * once from the file and remembered, so the journal can show it beside the
 * microphone (owner's word, 2026-12-09) without opening every recording
 * each time it is drawn. Not on the entry: how long someone spoke is a fact
 * about the file, and the file can go while the entry stays.
 */
export interface IRecordingLengths {
  all(): Promise<ReadonlyMap<string, number>>;
  /** Puts these in place of every length kept: a voice gone takes its length with it. */
  replace(lengths: ReadonlyMap<string, number>): Promise<void>;
  /** Every length, for when the person has every recording deleted. */
  clear(): Promise<void>;
}
