import {
  earliestLetterDay,
  latestLetterDay,
  letterNoticeAt,
  startOfLetterDay,
  type FutureLetter,
} from '../../domain/entities/FutureLetter';
import { LetterAlreadyWaitingError, LetterDayOutOfRangeError } from '../../domain/errors/LetterErrors';
import { NothingWasSaidError } from '../../domain/errors/MoodEntryErrors';
import type { IClock } from '../../domain/ports/IClock';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { IIdGenerator } from '../../domain/ports/IIdGenerator';
import type { ILetterNotice } from '../../domain/ports/ILetterNotice';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';

export interface LetterDraft {
  /** Any moment of the day it opens on. */
  readonly opensOn: Date;
  readonly source: FutureLetter['source'];
  /** What was recognised or typed; empty for a take nothing could be made out of. */
  readonly text: string;
  readonly durationMs: number | null;
  /** The take to keep as the letter's voice; null for a typed letter, or while voices are not kept. */
  readonly takeUri: string | null;
  /** What the morning's notification says, in the person's language. */
  readonly notice: { readonly title: string; readonly body: string };
}

/**
 * Seals a letter to one's future self (owner's word, 2026-12-15): kept apart
 * from the journal, its voice moved out of the recorder's scratch space
 * before the next take can overwrite it, and a notification set for ten in
 * the morning of its day.
 *
 * One letter at a time: a new one is refused while another is still to be
 * opened. A letter needs something in it: words, or a voice to play.
 */
export class SealFutureLetter {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly voices: IRecordingStore,
    private readonly notice: ILetterNotice,
    private readonly clock: IClock,
    private readonly ids: IIdGenerator,
  ) {}

  async execute(draft: LetterDraft): Promise<FutureLetter> {
    const now = this.clock.now();
    const opensOn = startOfLetterDay(draft.opensOn);

    if (opensOn < earliestLetterDay(now) || opensOn > latestLetterDay(now)) {
      throw new LetterDayOutOfRangeError(opensOn);
    }

    if ((await this.letters.findAll()).some((letter) => letter.openedAt === null)) {
      throw new LetterAlreadyWaitingError();
    }

    const id = this.ids.next();
    const hasRecording = draft.takeUri !== null && (await this.keepVoice(id, draft.takeUri));
    const text = draft.text.trim();

    if (text.length === 0 && !hasRecording) {
      throw new NothingWasSaidError();
    }

    const letter: FutureLetter = {
      id,
      writtenAt: now,
      opensOn,
      source: draft.source,
      text,
      durationMs: draft.durationMs,
      hasRecording,
      openedAt: null,
      replyIds: [],
      wishes: [],
      wishesRead: false,
    };

    await this.letters.save(letter);

    /*
     * Not waited for: asking the phone for notifications may put a question
     * on screen, and the letter is sealed whatever the answer. Its day still
     * brings it to home.
     */
    void this.notice.schedule(letterNoticeAt(opensOn), draft.notice).catch(() => false);

    return letter;
  }

  /** A voice that will not move costs the letter its voice, never the letter. */
  private async keepVoice(id: string, takeUri: string): Promise<boolean> {
    try {
      await this.voices.keep(id, takeUri);

      return true;
    } catch {
      return false;
    }
  }
}
