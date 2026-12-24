import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

import type { AddLetterWish } from '@/application/use-cases/AddLetterWish';
import type { AnswerLetterWish } from '@/application/use-cases/AnswerLetterWish';
import type { DeleteFutureLetter } from '@/application/use-cases/DeleteFutureLetter';
import type { FindLetterWishes } from '@/application/use-cases/FindLetterWishes';
import type { FindSpokenMoment } from '@/application/use-cases/FindSpokenMoment';
import type { GetFutureLetters, LetterShelf } from '@/application/use-cases/GetFutureLetters';
import type { GetLetterThread, LetterThread } from '@/application/use-cases/GetLetterThread';
import type { OpenFutureLetter } from '@/application/use-cases/OpenFutureLetter';
import type { SealFutureLetter } from '@/application/use-cases/SealFutureLetter';
import type { TranscribeTake } from '@/application/use-cases/TranscribeTake';
import type { FutureLetter, LetterDelay } from '@/domain/entities/FutureLetter';
import type { LetterWish } from '@/domain/entities/LetterWish';
import { AnalyzerUnreachableError } from '@/domain/errors/AnalysisErrors';
import { RecordingCancelledError } from '@/domain/errors/RecordingErrors';
import type { IAudioRecorder } from '@/domain/ports/IAudioRecorder';
import type { IHaptics } from '@/domain/ports/IHaptics';
import type { IMicrophonePermission, PermissionStatus } from '@/domain/ports/IMicrophonePermission';
import type { SpeechSpan } from '@/domain/ports/ISpeechTimeline';

import { stepAfter, stepBefore, type LetterStep } from './letterSteps';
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
 * step — it is not counted against the day's entries, not read by Vidlun
 * until it is opened (2026-12-22), and it goes back where it started: to
 * "Me", or to the opened letter it was begun under (owner's pick,
 * 2026-12-22).
 */
export type LetterStage =
  | { readonly kind: 'letterRecording'; readonly choice: LetterChoice; readonly after: OpenLetterStage | null }
  | { readonly kind: 'letterWriting'; readonly choice: LetterChoice; readonly after: OpenLetterStage | null }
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
  | OpenLetterStage
  | LettersStage;

/** An opened letter's page. */
export interface OpenLetterStage {
  readonly kind: 'letter';
  readonly letter: FutureLetter;
  /** Where it was opened from, and goes back to. */
  readonly from: LetterFrom;
  /** The day it is opened: the envelope opens on screen first. */
  readonly firstTime: boolean;
  readonly recordingUri: string | null;
  /** Where the speech is in the voice, for the word being said to be lit; null until read. */
  readonly speech: readonly SpeechSpan[] | null;
  /** The page on screen. A reply or a letter begun from it comes back to it. */
  readonly step: LetterStep;
  /** The day picked for the next letter, there again when a take or a text for it is left; null until one is. */
  readonly nextChoice: LetterChoice | null;
  /**
   * Its voice has played to the end, or its words have been read to the
   * bottom: the way on to the reply is there (owner's pick, 2026-12-17).
   * Kept with the stage, so a reply or a letter begun and left comes back to
   * this one with it still there.
   */
  readonly heard: boolean;
}

/**
 * What is known of the open letter's wishes. Held by the flow rather than by
 * the letter's stage: a letter left for a reply and come back to then shows
 * the same answers.
 */
export interface LetterWishes {
  readonly letterId: string;
  readonly list: readonly LetterWish[];
  /** How reading the letter for them stands: "offline" is a missing internet, "failed" anything else. */
  readonly reading: 'reading' | 'offline' | 'failed' | 'done';
}

/** "My letters", behind "Me" (owner's pick, 2026-12-22). What it shows is the flow's `letterThread`. */
export interface LettersStage {
  readonly kind: 'letters';
}

/** Where an opened letter is read from: home, "Me", or "My letters". */
export type LetterFrom = 'idle' | 'settings' | 'letters';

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
  readonly getLetterThread: GetLetterThread;
  readonly findLetterWishes: FindLetterWishes;
  readonly answerLetterWish: AnswerLetterWish;
  readonly addLetterWish: AddLetterWish;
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
  /** Every letter with its replies, for "My letters"; null until first read. */
  readonly letterThread: LetterThread | null;
  /** Reads them again: a reply on the page may have just been brought back. */
  readonly reloadLetterThread: () => void;
  readonly openLetters: () => void;
  readonly closeLetters: () => void;
  /** "By voice" or "As text" in "How to write it?", from "Me" or from under an opened letter. */
  readonly startLetter: (choice: LetterChoice, by: 'voice' | 'text', notice: LetterNoticeText) => void;
  /** From the letter's text screen: say it instead. */
  readonly recordLetterInstead: () => void;
  readonly submitLetter: (text: string) => void;
  /** Leaves the take or the text: back where it was begun, nothing kept. */
  readonly leaveLetter: () => void;
  /** "Home" under the sealed envelope. */
  readonly leaveSealedLetter: () => void;
  /** The envelope closed, or an opened one waking: felt as well as seen. */
  readonly letterSealed: () => void;
  readonly letterOpening: () => void;
  readonly openLetter: (id: string, from: LetterFrom) => void;
  /** The letter's notification was tapped: the letter due today, opened over home. */
  readonly openDueLetter: () => void;
  /** Back from a letter's page: to the one before it, or to where the letter was opened from. */
  readonly closeLetter: () => void;
  /** "Next": on to the page after this one. */
  readonly letterOnward: () => void;
  /** "Done" or "Not now" on the last page: out of the letter altogether. */
  readonly letterDone: () => void;
  /** Another day for the next letter. */
  readonly chooseNextLetter: (choice: LetterChoice) => void;
  readonly deleteLetter: (id: string) => void;
  /** The letter's voice ran to its end, or its words were read to the bottom. */
  readonly letterHeard: () => void;
  /** The open letter's wishes; null until a letter was opened. */
  readonly letterWishes: LetterWishes | null;
  /** Reads the open letter once more: "Try again" where that failed, and by itself where there was no internet. */
  readonly readLetterWishes: () => void;
  /** A wish typed by hand. */
  readonly addLetterWish: (text: string) => void;
  readonly answerLetterWish: (wishId: string, answer: NonNullable<LetterWish['answer']>) => void;
}

const SETTINGS: CaptureStage = { kind: 'settings' };

/** The screen a letter goes back to. */
function stageOf(from: LetterFrom): CaptureStage {
  switch (from) {
    case 'idle':
      return { kind: 'idle' };
    case 'settings':
      return SETTINGS;
    case 'letters':
      return { kind: 'letters' };
  }
}

/**
 * The letter to one's future self as a flow: the take or the text, the
 * sealing, and the opening on its day. The recorder is the journal's own,
 * so stopping, pausing and going on are the capture flow's calls.
 */
export function useLetterFlow(dependencies: LetterDependencies, host: LetterHost): LetterFlow {
  const [letters, setLetters] = useState<LetterShelf | null>(null);
  const [letterThread, setLetterThread] = useState<LetterThread | null>(null);
  const notice = useRef<LetterNoticeText>({ title: '', body: '' });
  const startingTake = useRef(false);
  const [letterWishes, setLetterWishes] = useState<LetterWishes | null>(null);
  /* The same, for what runs between renders: an answer and the read of a letter. */
  const wishesNow = useRef<LetterWishes | null>(null);
  /* Each answer is written after the one before it, so two quick taps cannot lose one. */
  const wishWrites = useRef<Promise<unknown>>(Promise.resolve());
  /* The letters being read right now: one left and opened again is not sent twice. */
  const beingRead = useRef(new Set<string>());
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

  const reloadLetterThread = useCallback(() => {
    void dependencies.getLetterThread
      .execute()
      .then(setLetterThread)
      .catch(() => undefined);
  }, [dependencies.getLetterThread]);

  /*
   * Read each time the page is arrived at, by its row or by the way back:
   * a letter or a reply opened from it may have been deleted or changed.
   */
  const onLetters = host.stage.kind === 'letters';

  useEffect(() => {
    if (onLetters) {
      reloadLetterThread();
    }
  }, [onLetters, reloadLetterThread]);

  const seal = useCallback(
    async (draft: Omit<Parameters<SealFutureLetter['execute']>[0], 'notice'>): Promise<void> => {
      const letter = await dependencies.sealFutureLetter.execute({ ...draft, notice: notice.current });

      setStage({ kind: 'letterSealed', opensOn: letter.opensOn, durationMs: letter.durationMs, letter });
      reloadLetters();
    },
    [dependencies.sealFutureLetter, reloadLetters, setStage],
  );

  const recordLetter = useCallback(
    (choice: LetterChoice, after: OpenLetterStage | null) => {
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
            setStage(after ?? SETTINGS);

            return;
          }

          fail(error, after ?? SETTINGS);
        });
    },
    [dependencies, fail, seal, setStage],
  );

  /* The take, once the microphone is there: asked for at the first tap, as the journal's is. */
  const beginTake = useCallback(
    (choice: LetterChoice, after: OpenLetterStage | null) => {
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
          setStage({ kind: 'letterRecording', choice, after });
          recordLetter(choice, after);
        }
      })()
        .catch((error: unknown) => {
          fail(error, after ?? SETTINGS);
        })
        .finally(() => {
          startingTake.current = false;
        });
    },
    [dependencies, fail, recordLetter, setMicStatus, setStage],
  );

  const putWishes = useCallback((next: LetterWishes) => {
    wishesNow.current = next;
    setLetterWishes(next);
  }, []);

  const readWishes = useCallback(
    (letterId: string) => {
      if (beingRead.current.has(letterId)) {
        return;
      }

      beingRead.current.add(letterId);
      dependencies.findLetterWishes
        .execute(letterId)
        .then((found) => {
          const known = wishesNow.current;

          // Another letter was opened since: this one keeps what was found, for when it is opened again.
          if (known?.letterId !== letterId) {
            return;
          }

          // An answer given meanwhile to a wish added by hand may not have been written yet.
          const here = new Map(known.list.map((wish) => [wish.id, wish]));

          putWishes({ letterId, list: found.map((wish) => here.get(wish.id) ?? wish), reading: 'done' });
        })
        .catch((error: unknown) => {
          const known = wishesNow.current;

          if (known?.letterId === letterId) {
            putWishes({ ...known, reading: error instanceof AnalyzerUnreachableError ? 'offline' : 'failed' });
          }
        })
        .finally(() => {
          beingRead.current.delete(letterId);
        });
    },
    [dependencies.findLetterWishes, putWishes],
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
            step: 'letter',
            nextChoice: null,
            heard: false,
          });
          reloadLetters();

          putWishes({
            letterId: id,
            list: opened.letter.wishes,
            reading: opened.letter.wishesRead ? 'done' : 'reading',
          });

          // Read as it is opened (owner's word, 2026-12-22), so the list is there once the envelope is out of the way.
          if (!opened.letter.wishesRead) {
            readWishes(id);
          }

          if (opened.recordingUri === null) {
            return;
          }

          void dependencies.findSpokenMoment
            .speechIn(opened.recordingUri)
            .then((speech) => {
              setStage((current) =>
                current.kind === 'letter' && current.letter.id === id ? { ...current, speech } : current,
              );
            })
            .catch(() => undefined);
        })
        .catch((error: unknown) => {
          fail(error, stageOf(from));
        });
    },
    [dependencies.findSpokenMoment, dependencies.openFutureLetter, fail, putWishes, readWishes, reloadLetters, setStage],
  );

  return {
    letters,
    reloadLetters,
    letterThread,
    reloadLetterThread,
    openLetters: useCallback(() => {
      setStage({ kind: 'letters' });
    }, [setStage]),
    closeLetters: useCallback(() => {
      setStage(SETTINGS);
    }, [setStage]),
    startLetter: useCallback(
      (choice: LetterChoice, by: 'voice' | 'text', text: LetterNoticeText) => {
        const current = stageNow.current;
        // Begun under an opened letter, leaving comes back to it as it was, and no envelope opens again.
        const after: OpenLetterStage | null =
          current.kind === 'letter' ? { ...current, firstTime: false, heard: true } : null;

        notice.current = text;

        if (by === 'voice') {
          beginTake(choice, after);
        } else {
          setStage({ kind: 'letterWriting', choice, after });
        }
      },
      [beginTake, setStage],
    ),
    recordLetterInstead: useCallback(() => {
      const current = stageNow.current;

      if (current.kind === 'letterWriting') {
        beginTake(current.choice, current.after);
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
      const current = stageNow.current;

      if (current.kind === 'letterRecording') {
        dependencies.recorder.cancel();
      }

      setStage(
        current.kind === 'letterRecording' || current.kind === 'letterWriting' ? (current.after ?? SETTINGS) : SETTINGS,
      );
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


      if (current.kind !== 'letter') {
        setStage({ kind: 'idle' });

        return;
      }

      const step = stepBefore(current.step);

      setStage(step === null ? stageOf(current.from) : { ...current, step });
    }, [setStage]),
    letterOnward: useCallback(() => {
      const current = stageNow.current;
      const step = current.kind === 'letter' ? stepAfter(current.step) : null;

      if (current.kind === 'letter' && step !== null) {
        // No envelope on the way back, nor for a letter read that far.
        setStage({ ...current, step, firstTime: false, heard: true });
      }
    }, [setStage]),
    letterDone: useCallback(() => {
      const current = stageNow.current;

      setStage(current.kind === 'letter' ? stageOf(current.from) : { kind: 'idle' });
    }, [setStage]),
    chooseNextLetter: useCallback(
      (choice: LetterChoice) => {
        setStage((current) => (current.kind === 'letter' ? { ...current, nextChoice: choice } : current));
      },
      [setStage],
    ),
    deleteLetter: useCallback(
      (id: string) => {
        void dependencies.deleteFutureLetter
          .execute(id)
          .then(() => dependencies.getFutureLetters.execute())
          .then((shelf) => {
            setLetters(shelf);

            const current = stageNow.current;

            if (current.kind === 'letter' && current.letter.id === id) {
              // "My letters" with none left has nothing to say, and "Me" no longer leads to it.
              setStage(current.from === 'letters' && shelf.count === 0 ? SETTINGS : stageOf(current.from));
            }
          })
          .catch((error: unknown) => {
            fail(error, stageNow.current);
          });
      },
      [dependencies.deleteFutureLetter, dependencies.getFutureLetters, fail, setStage],
    ),
    letterHeard: useCallback(() => {
      setStage((current) => (current.kind === 'letter' && !current.heard ? { ...current, heard: true } : current));
    }, [setStage]),
    letterWishes,
    readLetterWishes: useCallback(() => {
      const known = wishesNow.current;

      if (known !== null) {
        // Waiting for the internet looks the same through every try; a tap is answered at once.
        if (known.reading === 'failed') {
          putWishes({ ...known, reading: 'reading' });
        }

        readWishes(known.letterId);
      }
    }, [putWishes, readWishes]),
    addLetterWish: useCallback(
      (text: string) => {
        const letterId = wishesNow.current?.letterId;

        if (letterId === undefined) {
          return;
        }

        wishWrites.current = wishWrites.current
          .then(() => dependencies.addLetterWish.execute(letterId, text))
          .then((wish) => {
            const known = wishesNow.current;

            // The letter may have been read just now, and this one with it.
            if (known?.letterId === letterId && !known.list.some((each) => each.id === wish.id)) {
              putWishes({ ...known, list: [...known.list, wish] });
            }
          })
          .catch((error: unknown) => {
            fail(error, stageNow.current);
          });
      },
      [dependencies.addLetterWish, fail, putWishes],
    ),
    answerLetterWish: useCallback(
      (wishId: string, answer: NonNullable<LetterWish['answer']>) => {
        const known = wishesNow.current;

        if (known === null) {
          return;
        }

        const { letterId } = known;

        putWishes({ ...known, list: known.list.map((wish) => (wish.id === wishId ? { ...wish, answer } : wish)) });
        wishWrites.current = wishWrites.current
          .then(() => dependencies.answerLetterWish.execute(letterId, wishId, answer))
          .catch((error: unknown) => {
            fail(error, stageNow.current);
          });
      },
      [dependencies.answerLetterWish, fail, putWishes],
    ),
  };
}
