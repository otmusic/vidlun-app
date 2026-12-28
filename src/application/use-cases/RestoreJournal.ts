import { hasOwnMoods, type MoodColours } from '../../domain/entities/MoodColours';
import type { BackupLetters, IBackupArchive, PickedFile } from '../../domain/ports/IBackupArchive';
import type { IFilePicker } from '../../domain/ports/IFilePicker';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';
import type { LetterShelfSource } from './BackUpJournal';
import type { ImportJournal, ImportOutcome } from './ImportJournal';

export interface RestoreOutcome extends ImportOutcome {
  /** Recordings that came back and are kept again. */
  readonly recordings: number;
  /** The person's own mood names and colours, to be put on; null when this phone keeps what it has. */
  readonly moodColours: MoodColours | null;
}

/**
 * A backup coming home, with its voice (owner's word, 2026-11-18).
 *
 * The entries merge as they always did — nothing already here is touched.
 * Then each recording in the file goes back to its entry, however old —
 * the app no longer deletes a voice on its own (owner's word, 2026-11-18) —
 * unless the person has turned keeping recordings off, the entry is not
 * here, or it already has its audio. A recording that cannot be read is
 * skipped; the entries are what must come back.
 *
 * The person's own mood names and colours come back by the same rule as the
 * entries: to a phone that has none of its own, never over them.
 *
 * The file the person picked is given back to the picker however the
 * restore ends: its copy holds the whole journal and its voice, and must
 * not outlive the reading.
 */
export class RestoreJournal {
  constructor(
    private readonly importJournal: ImportJournal,
    private readonly repository: IMoodEntryRepository,
    private readonly recordings: IRecordingStore,
    private readonly archive: IBackupArchive,
    private readonly picker: IFilePicker,
    /** Where letters to one's future self come back to; null where there is nowhere. */
    private readonly letterShelf: LetterShelfSource | null = null,
  ) {}

  /** Null when the person closed the picker without choosing a file. */
  async execute(keepRecordings: boolean, moodsHere: MoodColours): Promise<RestoreOutcome | null> {
    const file = await this.picker.pickFile();

    if (file === null) {
      return null;
    }

    try {
      return await this.restoreFrom(file, keepRecordings, moodsHere);
    } finally {
      await this.picker.discard(file);
    }
  }

  private async restoreFrom(
    file: PickedFile,
    keepRecordings: boolean,
    moodsHere: MoodColours,
  ): Promise<RestoreOutcome> {
    try {
      const opened = await this.archive.open(file);
      const outcome = {
        ...(await this.importJournal.execute(opened.json)),
        moodColours: hasOwnMoods(moodsHere) ? null : (opened.moodColours ?? null),
      };

      await this.restoreLetters(opened.letters, keepRecordings);

      if (!keepRecordings || opened.recordings.length === 0) {
        return { ...outcome, recordings: 0 };
      }

      const alreadyHeard = await this.recordings.withAudio();
      let restored = 0;

      for (const recording of opened.recordings) {
        const entry = alreadyHeard.has(recording.entryId)
          ? null
          : await this.repository.findById(recording.entryId);

        if (entry === null) {
          continue;
        }

        try {
          await this.recordings.keep(recording.entryId, recording.uri);
          restored += 1;
        } catch {
          // One unreadable recording costs that recording, never the restore.
        }
      }

      return { ...outcome, recordings: restored };
    } finally {
      await this.archive.close();
    }
  }

  /**
   * The letters come back as the entries do: one already here is left as it
   * is. A letter's voice comes with it unless keeping recordings is off, and
   * then the letter is its words alone, as it would have been written.
   */
  private async restoreLetters(backup: BackupLetters | undefined, keepRecordings: boolean): Promise<void> {
    if (this.letterShelf === null || backup === undefined || backup.letters.length === 0) {
      return;
    }

    const here = new Set((await this.letterShelf.letters.findAll()).map((letter) => letter.id));

    for (const letter of backup.letters) {
      if (here.has(letter.id)) {
        continue;
      }

      const voice = backup.voices.find((each) => each.entryId === letter.id);
      let hasRecording = false;

      if (keepRecordings && voice !== undefined) {
        try {
          await this.letterShelf.voices.keep(letter.id, voice.uri);
          hasRecording = true;
        } catch {
          // The letter's words still come back.
        }
      }

      // A spoken letter nothing was made out of is its voice; without the voice there is nothing to open.
      if (hasRecording || letter.text.length > 0) {
        await this.letterShelf.letters.save({ ...letter, hasRecording });
      }
    }
  }
}
