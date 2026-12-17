import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import type { DeleteFutureLetter } from '@/application/use-cases/DeleteFutureLetter';
import type { FindSpokenMoment } from '@/application/use-cases/FindSpokenMoment';
import type { GetFutureLetters, LetterShelf } from '@/application/use-cases/GetFutureLetters';
import type { GetLetterDay, LetterDay } from '@/application/use-cases/GetLetterDay';
import type { OpenFutureLetter } from '@/application/use-cases/OpenFutureLetter';
import type { SealFutureLetter } from '@/application/use-cases/SealFutureLetter';
import type { TranscribeTake } from '@/application/use-cases/TranscribeTake';
import type { FutureLetter, LetterDelay } from '@/domain/entities/FutureLetter';
import { RecordingCancelledError } from '@/domain/errors/RecordingErrors';
import type { IAudioRecorder } from '@/domain/ports/IAudioRecorder';
import type { IHaptics } from '@/domain/ports/IHaptics';
import type { IMicrophonePermission, PermissionStatus } from '@/domain/ports/IMicrophonePermission';
import type { SpeechSpan } from '@/domain/ports/ISpeechTimeline';

import type { CaptureStage } from './useCaptureFlow';

/** When a letter opens: the day, and which of the ready-made choices it was, null for a day of one's own. */
export interface LetterChoice {
  readonly opensOn: Date;
  readonly delay: LetterDelay | null;
}

/** What the morning's notification says, in the person's language. */
export interface LetterNoticeText {
  readonly title: string;
  readonly body: string;
}

/**
 * The letter's screens (owner's word, 2026-12-15). Its own stages rather
 * than the entry's with a flag: a letter leaves the capture path at every
 * step — it is not counted against the day's entries, not read by Vidlun,
 * and it goes back to "Me", where it started.
 */
export type LetterStage =
  | { readonly kind: 'letterRecording'; readonly choice: LetterChoice }
  | { readonly kind: 'letterWriting'; readonly choice: LetterChoice }
  /**
   * The envelope: open while the words are recognised (the letter null),
   * then closed over the letter. The day and the length are known from the
   * start, so the words under the envelope have their place from the first
   * frame and nothing moves when the letter arrives.
   */
  | {
      readonly kind: 'letterSealed';
      readonly opensOn: Date;
      readonly durationMs: number | null;
      readonly letter: FutureLetter | null;
    }
  | {
      readonly kind: 'letter';
      readonly letter: FutureLetter;
      /** Where it was opened from, and goes back to: the journal, from a reply's card (2026-12-17). */
      readonly from: LetterFrom;
      /** The day it is opened: the envelope opens on screen first. */
      readonly firstTime: boolean;
      readonly recordingUri: string | null;
      /** Where the speech is in the voice, for the word being said to be lit; null until read. */
      readonly speech: readonly SpeechSpan[] | null;
      /** The journal on the day it was written, shown under it; null until read. */
      readonly day: LetterDay | null;
      /**
       * Its voice has played to the end, or its words have been read to the
       * bottom: the invitation to answer it is shown (owner's pick,
       * 2026-12-17). Kept with the stage, so a reply begun and left comes
       * back to the letter with the invitation still there.
       */
      readonly heard: boolean;
    };

/** Where an opened letter is read from: home, "Me", or the journal. */
export type LetterFrom = 'idle' | 'settings' | 'history';

/** An opened letter's page: what an entry opened from it goes back to. */
export type OpenLetterStage = Extract<LetterStage, { readonly kind: 'letter' }>;

export interface LetterDependencies {
  readonly recorder: IAudioRecorder;
  readonly haptics: IHaptics;
  readonly transcribeTake: TranscribeTake;
  readonly microphonePermission: IMicrophonePermission;
  readonly findSpokenMoment: FindSpokenMoment;
  /** False keeps a spoken letter's words and lets its voice go, as an entry's would. */
  readonly keepRecordings: boolean;
  readonly sealFutureLetter: SealFutureLetter;
  readonly getFutureLetters: GetFutureLetters;
  readonly openFutureLetter: OpenFutureLetter;
  readonly deleteFutureLetter: DeleteFutureLetter;
  readonly getLetterDay: GetLetterDay;
}

/** The slice of the capture flow the letter's screens move through. */
export interface LetterHost {
  readonly stage: CaptureStage;
  readonly setStage: Dispatch<SetStateAction<CaptureStage>>;
  /** Says what went wrong over the screen and goes to `backTo`. */
  readonly fail: (error: unknown, backTo?: CaptureStage) => void;
  readonly setMicStatus: (status: PermissionStatus) => void;
}

export interface LetterFlow {
  /** Where the letters stand; null until first read. */
  readonly letters: LetterShelf | null;
  /** Re-reads them: a sealed letter's day can come while the app sits open. */
  readonly reloadLetters: () => void;
  /** "Record" or "or as text" in "When to open?". */
  readonly startLetter: (choice: LetterChoice, by: 'voice' | 'text', notice: LetterNoticeText) => void;
  /** From the letter's text screen: say it instead. */
  readonly recordLetterInstead: () => void;
  readonly submitLetter: (text: string) => void;
  /** Leaves the take or the text: back to "Me", nothing kept. */
  readonly leaveLetter: () => void;
  /** "Home" under the sealed envelope. */
  readonly leaveSealedLetter: () => void;
  /** The wax seal pressed onto the envelope, or an opened one's seal breaking: felt as well as seen. */
  readonly letterSealed: () => void;
  readonly letterOpening: () => void;
  readonly openLetter: (id: string, from: LetterFrom) => void;
  /** The letter's notification was tapped: the letter due today, opened over home. */
  readonly openDueLetter: () => void;
  readonly closeLetter: () => void;
  readonly deleteLetter: (id: string) => void;
  /** The letter's voice ran to its end, or its words were read to the bottom. */
  readonly letterHeard: () => void;
  /**
   * Reads the journal on the letter's day again, for the page on screen or
   * held under an entry opened from it: an entry there may have just been
   * changed or deleted.
   */
  readonly readLetterDay: (letter: FutureLetter) => void;
}

const SETTINGS: CaptureStage = { kind: 'settings' };

/** The screen a letter goes back to. */
function stageOf(from: LetterFrom): CaptureStage {
  switch (from) {
    case 'idle':
      return { kind: 'idle' };
    case 'settings':
      return SETTINGS;
    case 'history':
      return { kind: 'history' };
  }
}

/**
 * The letter to one's future self as a flow: the take or the text, the
 * sealing, and the opening on its day. The recorder is the journal's own,
 * so stopping, pausing and going on are the capture flow's calls.
 */
export function useLetterFlow(dependencies: LetterDependencies, host: LetterHost): LetterFlow {
  const [letters, setLetters] = useState<LetterShelf | null>(null);
  const notice = useRef<LetterNoticeText>({ title: '', body: '' });
  const startingTake = useRef(false);
  const { setStage, fail, setMicStatus } = host;
  const stageNow = useRef(host.stage);

  stageNow.current = host.stage;

  const reloadLetters = useCallback(() => {
    void dependencies.getFutureLetters
      .execute()
      .then(setLetters)
      .catch(() => undefined);
  }, [dependencies.getFutureLetters]);

  useEffect(() => {
    reloadLetters();
  }, [reloadLetters]);

  const seal = useCallback(
    async (draft: Omit<Parameters<SealFutureLetter['execute']>[0], 'notice'>): Promise<void> => {
      const letter = await dependencies.sealFutureLetter.execute({ ...draft, notice: notice.current });

      setStage({ kind: 'letterSealed', opensOn: letter.opensOn, durationMs: letter.durationMs, letter });
      reloadLetters();
    },
    [dependencies.sealFutureLetter, reloadLetters, setStage],
  );

  const recordLetter = useCallback(
    (choice: LetterChoice) => {
      void dependencies.transcribeTake.prepare();

      let takeUri: string | null = null;

      dependencies.recorder
        .start()
        .then(async (take) => {
          takeUri = take.uri;
          dependencies.haptics.settle();
          setStage({ kind: 'letterSealed', opensOn: choice.opensOn, durationMs: take.durationMs, letter: null });

          /*
           * Words the model could not make out still leave a letter when its
           * voice is kept: the voice is the letter. Without the voice there
           * would be nothing to open.
           */
          const text = await dependencies.transcribeTake.execute(take).then(
            (spoken) => spoken.text,
            (error: unknown) => {
              if (dependencies.keepRecordings) {
                return '';
              }

              throw error;
            },
          );

          await seal({
            opensOn: choice.opensOn,
            source: 'voice',
            text,
            durationMs: take.durationMs,
            takeUri: dependencies.keepRecordings ? take.uri : null,
          });

          if (!dependencies.keepRecordings) {
            dependencies.recorder.discard(take.uri);
          }
        })
        .catch((error: unknown) => {
          if (takeUri !== null) {
            dependencies.recorder.discard(takeUri);
          }

          if (error instanceof RecordingCancelledError) {
            setStage(SETTINGS);

            return;
          }

          fail(error, SETTINGS);
        });
    },
    [dependencies, fail, seal, setStage],
  );

  /* The take, once the microphone is there: asked for at the first tap, as the journal's is. */
  const beginTake = useCallback(
    (choice: LetterChoice) => {
      if (startingTake.current) {
        return;
      }

      startingTake.current = true;
      dependencies.haptics.tap();

      void (async () => {
        const current = await dependencies.microphonePermission.status();
        const settled = current === 'undetermined' ? await dependencies.microphonePermission.request() : current;

        setMicStatus(settled);

        if (settled === 'granted') {
          setStage({ kind: 'letterRecording', choice });
          recordLetter(choice);
        }
      })()
        .catch((error: unknown) => {
          fail(error, SETTINGS);
        })
        .finally(() => {
          startingTake.current = false;
        });
    },
    [dependencies, fail, recordLetter, setMicStatus, setStage],
  );

  const readLetterDay = useCallback(
    (letter: FutureLetter) => {
      void dependencies.getLetterDay
        .execute(letter.writtenAt)
        .then((day) => {
          setStage((current) => {
            if (current.kind === 'letter' && current.letter.id === letter.id) {
              return { ...current, day };
            }

            return current.kind === 'detail' && current.backTo?.kind === 'letter' && current.backTo.letter.id === letter.id
              ? { ...current, backTo: { ...current.backTo, day } }
              : current;
          });
        })
        // Without it the letter reads as it is, with nothing under it.
        .catch(() => undefined);
    },
    [dependencies.getLetterDay, setStage],
  );

  const openLetter = useCallback(
    (id: string, from: LetterFrom) => {
      void dependencies.openFutureLetter
        .execute(id)
        .then((opened) => {
          setStage({
            kind: 'letter',
            letter: opened.letter,
            from,
            firstTime: opened.firstTime,
            recordingUri: opened.recordingUri,
            speech: null,
            day: null,
            heard: false,
          });
          reloadLetters();
          readLetterDay(opened.letter);

          if (opened.recordingUri === null) {
            return;
          }

          void dependencies.findSpokenMoment
            .speechIn(opened.recordingUri)
            .then((speech) => {
              setStage((current) =>
                current.kind === 'letter' && current.letter.id === id
                  ? { ...current, speech }
                  : current,
              );
            })
            .catch(() => undefined);
        })
        .catch((error: unknown) => {
          fail(error, stageOf(from));
        });
    },
    [dependencies.findSpokenMoment, dependencies.openFutureLetter, fail, readLetterDay, reloadLetters, setStage],
  );

  return {
    letters,
    reloadLetters,
    startLetter: useCallback(
      (choice: LetterChoice, by: 'voice' | 'text', text: LetterNoticeText) => {
        notice.current = text;

        if (by === 'voice') {
          beginTake(choice);
        } else {
          setStage({ kind: 'letterWriting', choice });
        }
      },
      [beginTake, setStage],
    ),
    recordLetterInstead: useCallback(() => {
      const current = stageNow.current;

      if (current.kind === 'letterWriting') {
        beginTake(current.choice);
      }
    }, [beginTake]),
    submitLetter: useCallback(
      (text: string) => {
        const current = stageNow.current;

        if (current.kind !== 'letterWriting') {
          return;
        }

        setStage({ kind: 'letterSealed', opensOn: current.choice.opensOn, durationMs: null, letter: null });
        seal({ opensOn: current.choice.opensOn, source: 'text', text, durationMs: null, takeUri: null }).catch(
          (error: unknown) => {
            fail(error, current);
          },
        );
      },
      [fail, seal, setStage],
    ),
    leaveLetter: useCallback(() => {
      if (stageNow.current.kind === 'letterRecording') {
        dependencies.recorder.cancel();
      }

      setStage(SETTINGS);
    }, [dependencies.recorder, setStage]),
    leaveSealedLetter: useCallback(() => {
      setStage({ kind: 'idle' });
    }, [setStage]),
    letterSealed: useCallback(() => {
      dependencies.haptics.success();
    }, [dependencies.haptics]),
    letterOpening: useCallback(() => {
      dependencies.haptics.notice();
    }, [dependencies.haptics]),
    openLetter,
    openDueLetter: useCallback(() => {
      void dependencies.getFutureLetters
        .execute()
        .then((shelf) => {
          setLetters(shelf);

          if (shelf.due !== null) {
            openLetter(shelf.due.id, 'idle');
          }
        })
        .catch(() => undefined);
    }, [dependencies.getFutureLetters, openLetter]),
    closeLetter: useCallback(() => {
      const current = stageNow.current;

      setStage(current.kind === 'letter' ? stageOf(current.from) : { kind: 'idle' });
    }, [setStage]),
    deleteLetter: useCallback(
      (id: string) => {
        void dependencies.deleteFutureLetter
          .execute(id)
          .then(() => {
            reloadLetters();

            const current = stageNow.current;

            if (current.kind === 'letter' && current.letter.id === id) {
              setStage(stageOf(current.from));
            }
          })
          .catch((error: unknown) => {
            fail(error, stageNow.current);
          });
      },
      [dependencies.deleteFutureLetter, fail, reloadLetters, setStage],
    ),
    letterHeard: useCallback(() => {
      setStage((current) => (current.kind === 'letter' && !current.heard ? { ...current, heard: true } : current));
    }, [setStage]),
    readLetterDay,
  };
}
