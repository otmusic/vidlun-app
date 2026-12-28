import { Alert, AppState, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAudioRecorder } from 'expo-audio';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ITranscriptionService } from '@/domain/ports/ITranscriptionService';
import { createContainer, type Container } from '@/di/container';
import { createTranslator, listedAffirmations, type Locale, type Translate, type TranslationKey } from '@/i18n';
import type { LockMethod } from '@/domain/ports/IScreenLock';
import { SPEECH_RECORDING_OPTIONS } from '@/infrastructure/audio/recordingOptions';
import { ManualTranscriptionService } from '@/infrastructure/transcription/ManualTranscriptionService';
import {
  affirmationFrequencyFor,
  entitlementOf,
  readsInFull,
  type Entitlement,
} from '@/domain/entities/Entitlement';
import { wornNames, wornPalette } from '@/domain/entities/MoodColours';
import { DEFAULT_SETTINGS, type Settings } from '@/domain/ports/ISettings';
import { bundledModelUri } from '@/infrastructure/transcription/bundledModel';
import { SPEECH_MODEL } from '@/infrastructure/transcription/speechModel';
import { OnDeviceTranscriptionService } from '@/infrastructure/transcription/OnDeviceTranscriptionService';
import { openParakeetEngine } from '@/infrastructure/transcription/parakeetEngine';
import { openSpeechEngine } from '@/infrastructure/transcription/whisperEngine';
import { AppText } from '@/presentation/components/AppText';
import { SplashOverlay } from '@/presentation/components/SplashOverlay';
import { moodWords } from '@/presentation/components/moodWords';
import { useCaptureFlow } from '@/presentation/hooks/useCaptureFlow';
import { useJournalLock } from '@/presentation/hooks/useJournalLock';
import { useRecordLink } from '@/presentation/hooks/useRecordLink';
import { CaptureFlowScreen } from '@/presentation/screens/CaptureFlowScreen';
import { LockCover, LockScreen } from '@/presentation/screens/LockScreen';
import { opensWhileLocked } from '@/presentation/screens/lockRules';
import type { BackupProgress } from '@/presentation/screens/ProfileScreen';
import { letterNoticeText } from '@/presentation/screens/letterWords';
import type { RestoreOutcome } from '@/application/use-cases/RestoreJournal';
import { OnboardingScreen } from '@/presentation/screens/OnboardingScreen';
import { Screen } from '@/presentation/screens/Screen';
import { ThemeProvider, useTheme } from '@/presentation/theme/ThemeProvider';
import { emotionLabel } from '@/presentation/components/emotionDisplay';
import { CoverContext, useAway } from '@/presentation/components/Cover';

/** The splash holds at least this long, so a fast open is a beat, not a blink. */
const MIN_SPLASH_MS = 1_200;

/** Past this the wait stops being a wait; the quiet failure state takes over. */
const SPLASH_GIVES_UP_MS = 5_000;

/**
 * The beat between the door appearing and Face ID being asked for. A take
 * from a widget, arriving in the same moment, starts within it and keeps the
 * prompt off the recording screen.
 */
const ASK_FOR_FACE_AFTER_MS = 450;

/** The lock is called what opens the phone. */
const LOCK_NAMES: Readonly<Record<LockMethod, TranslationKey>> = {
  face: 'lock.nameFace',
  touch: 'lock.nameTouch',
  passcode: 'lock.namePasscode',
};

interface Wiring {
  readonly container?: Container;
  readonly failure?: string;
}

/**
 * The composition root. expo-audio only hands out a recorder through a hook,
 * so the native instance is created here and the container wraps it — which
 * also keeps `src/presentation` free of any import from `src/infrastructure`.
 */
export default function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const locale = settings.locale;
  const transcription = useTranscription(locale);
  const nativeRecorder = useAudioRecorder(SPEECH_RECORDING_OPTIONS);

  const wiring = useMemo<Wiring>(() => {
    try {
      return { container: createContainer({ transcription }) };
    } catch (error) {
      return { failure: error instanceof Error ? error.message : String(error) };
    }
  }, [transcription]);

  return (
    /* Gesture handler needs a root of its own, or a swipe never reaches a row. */
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
      <ThemeProvider choice={settings.theme} moods={wornPalette(settings.moodColours)}>
      {wiring.container === undefined ? (
        <SetupNeeded detail={wiring.failure ?? ''} />
      ) : (
        <Vidlun
          container={wiring.container}
          nativeRecorder={nativeRecorder}
          locale={locale}
          settings={settings}
          onSettingsChange={setSettings}
        />
      )}
        <PrivacyCurtain locked={settings.journalLock} />
        <ThemedStatusBar />
      </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Vidlun(props: {
  readonly container: Container;
  readonly nativeRecorder: Parameters<Container['createAudioRecorder']>[0];
  readonly locale: Locale;
  readonly settings: Settings;
  readonly onSettingsChange: (settings: Settings) => void;
}): React.JSX.Element {
  const { container, locale } = props;
  const { moodColours } = props.settings;
  const t = useMemo(() => createTranslator(locale, moodWords(wornNames(moodColours))), [locale, moodColours]);
  const { onSettingsChange } = props;

  /*
   * The splash may not lift before this lands: whether the launch goes to
   * onboarding or to home is written in the settings, and revealing the
   * default's guess would flash the wrong screen at whoever returns daily.
   */
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    void container.settings.read().then((read) => {
      onSettingsChange(read);
      setSettingsLoaded(true);
    });
  }, [container.settings, onSettingsChange]);

  /*
   * Notes to support leave from an outbox, so the sheet never waits on the
   * network: whatever could not go last time goes at the next opening or
   * the next return to the foreground.
   */
  useEffect(() => {
    void container.feedback.flush();

    const watch = onReturnFromBackground(() => {
      void container.feedback.flush();
    });

    return () => {
      watch.remove();
    };
  }, [container.feedback]);

  /*
   * Backups, picked copies and unkept takes an earlier session left in the
   * cache go at launch, before anything new is made or recorded — the
   * settings are still loading, so no take can have begun. Once per launch
   * only: a backup or a take may be on its way by any later render.
   */
  const swept = useRef(false);

  useEffect(() => {
    if (swept.current) {
      return;
    }

    swept.current = true;
    void container.leftoverFiles.sweep();
    // Off the main thread and quiet: a file it cannot move stays readable, never lost.
    void container.protectAppData().catch(() => undefined);
  }, [container.leftoverFiles, container.protectAppData]);

  const changeSettings = useCallback(
    (next: Settings) => {
      onSettingsChange(next);
      void container.settings.write(next);

      /*
       * Switching this off is a request to be rid of the voice, not only to
       * stop adding to it. The screen said so before asking; this is where it
       * happens.
       */
      if (!next.keepRecordings) {
        void container.forgetAllRecordings();
      }
    },
    [container, onSettingsChange],
  );
  /*
   * Asked of the store rather than remembered: a subscription can end, start
   * or refund without this app being open, and a flag we wrote ourselves
   * would outlive it. This includes the trial — the store runs it now.
   *
   * Null until the store first answers: the older entries and the
   * affirmation's period hang on it (owner's word, 2026-11-17), and showing
   * a subscriber locks for the moment it takes to ask would be wrong.
   */
  const [entitlement, setEntitlement] = useState<Entitlement | null>(null);
  /** The day the free trial ends, which is all the trial's card says (owner's word, 2026-11-24). */
  const [trialEndsAt, setTrialEndsAt] = useState<Date | null>(null);

  const readStatus = useCallback(() => {
    void props.container.purchases
      .status()
      .then((status) => {
        setEntitlement(entitlementOf(status));
        setTrialEndsAt(status.inTrial ? status.renewsAt : null);
      })
      .catch(() => {
        // A store that will not answer is not a reason to lock someone out of
        // the rest of the app; it only means the paid half stays closed.
        setEntitlement((known) => known ?? 'none');
      });
  }, [props.container.purchases]);

  const readsAll = entitlement !== null && readsInFull(entitlement);
  /*
   * How often the affirmation comes and how long a pick is kept: monthly
   * without a subscription (owner's word, 2026-11-17). Null until the store
   * answers, so the pick is not read under one period and then another.
   */
  const affirmationFrequency =
    entitlement === null
      ? null
      : affirmationFrequencyFor(props.settings.affirmationFrequency, readsAll);

  useEffect(readStatus, [readStatus]);

  // A code redeemed in Apple's sheet, a renewal, a refund: the store says so
  // when it happens, and the paid half opens or closes then, not next launch.
  useEffect(
    () => props.container.purchases.onStatusChange(readStatus),
    [props.container.purchases, readStatus],
  );


  const recorder = useMemo(
    () => container.createAudioRecorder(props.nativeRecorder),
    [container, props.nativeRecorder],
  );

  // The keys the affirmation's five are dealt from, in the app's language.
  const affirmationKeys = useMemo(() => listedAffirmations(locale).map((each) => each.key), [locale]);
  /*
   * Built once per change of what it holds. A new object on every render made
   * every callback in the flow that depends on it new as well, and the flow
   * with them, so each render of the app re-rendered the journal's cards
   * under an opened entry (performance review, 2026-11-26).
   */
  const flowDependencies = useMemo(
    () => ({
      recorder,
      haptics: container.haptics,
      transcribeTake: container.transcribeTake,
      warmAnalysis: container.warmAnalysis,
      createVoiceEntry: container.createVoiceEntry,
      createTextEntry: container.createTextEntry,
      confirmEntry: container.confirmEntry,
      deleteEntry: container.deleteEntry,
      getHistory: container.getHistory,
      findRecording: container.findRecording,
      compactRecordings: container.compactRecordings,
      findRecordedEntries: container.findRecordedEntries,
      keepRecordings: props.settings.keepRecordings,
      affirmationFrequency,
      parkedTake: container.parkedTake,
      createUnheardEntry: container.createUnheardEntry,
      unheardEntries: container.unheardEntries,
      hearUnheardEntries: container.hearUnheardEntries,
      measureVoices: container.measureVoices,
      describeVoice: container.describeVoice,
      findSpokenMoment: container.findSpokenMoment,
      knownTopics: container.knownTopics,
      microphonePermission: container.microphonePermission,
      getHomeView: container.getHomeView,
      getWeekSummary: container.getWeekSummary,
      getWeekNeighbours: container.getWeekNeighbours,
      getMonthSummary: container.getMonthSummary,
      getMonthVoice: container.getMonthVoice,
      getMonthMood: container.getMonthMood,
      composeMonthVoice: container.composeMonthVoice,
      getPastMonths: container.getPastMonths,
      getWeekThemes: container.getWeekThemes,
      getTopicCounts: container.getTopicCounts,
      getTopicPage: container.getTopicPage,
      getWeekEmotions: container.getWeekEmotions,
      findMoodPatterns: container.findMoodPatterns,
      getVocabularyGrowth: container.getVocabularyGrowth,
      getMilestones: container.getMilestones,
      markMilestone: container.markMilestone,
      forgetMilestone: container.forgetMilestone,
      /*
       * The free week is the whole entitlement so far. Buying what comes after
       * it is M5's, and lands behind this same pair of flags rather than beside
       * them.
       */
      hasNarrativeAccess: readsAll,
      clock: container.clock,
      purchases: container.purchases,
      onEntitlementChanged: readStatus,
      askForReview: container.askForReview,
      checkForUpdate: container.checkForUpdate,
      keepAffirmation: container.keepAffirmation,
      dealAffirmations: container.dealAffirmations,
      affirmationKeys,
      sealFutureLetter: container.sealFutureLetter,
      getFutureLetters: container.getFutureLetters,
      openFutureLetter: container.openFutureLetter,
      deleteFutureLetter: container.deleteFutureLetter,
      getLetterThread: container.getLetterThread,
      answerFutureLetter: container.answerFutureLetter,
      findLetterWishes: container.findLetterWishes,
      answerLetterWish: container.answerLetterWish,
      addLetterWish: container.addLetterWish,
    }),
    [affirmationFrequency, affirmationKeys, container, props.settings.keepRecordings, readStatus, readsAll, recorder],
  );
  const flow = useCaptureFlow(flowDependencies);

  /*
   * Whenever the preference moves, and once when the app opens: a reminder
   * scheduled by a previous install of these settings is not something the
   * phone forgets on its own. The latest settings travel through a ref so a
   * theme or language change does not cancel and reschedule notifications.
   */
  const settingsRef = useRef(props.settings);

  settingsRef.current = props.settings;

  const { reminderOn, reminderHour, reminderMinute } = props.settings;
  /*
   * The last day of the rolling week is today. Held as the yes-or-no it is
   * rather than as the journal it is read from: the journal reloads on every
   * save and every return to the front, and each reload used to reschedule
   * the whole week for an answer that had not changed.
   */
  const wroteToday = (flow.home?.week.at(-1)?.entryCount ?? 0) > 0;

  useEffect(() => {
    if (!reminderOn) {
      void container.reminders.cancel();

      return;
    }

    void container.reminders
      .schedule({
        at: { hour: reminderHour, minute: reminderMinute },
        text: { title: t('reminder.title'), body: t('reminder.body') },
        now: container.clock.now(),
        // An entry made this evening takes tonight's nudge away rather than
        // racing it.
        skipToday: wroteToday,
      })
      .then((scheduled) => {
        /*
         * Permission refused means nothing will ever arrive, and a switch
         * left on would be the app promising what it cannot do. Flipping it
         * back is the honest answer, and it is also the visible one.
         */
        if (!scheduled) {
          onSettingsChange({ ...settingsRef.current, reminderOn: false });
        }
      });
  }, [
    container.clock,
    container.reminders,
    onSettingsChange,
    reminderOn,
    reminderHour,
    reminderMinute,
    t,
    wroteToday,
  ]);

  /*
   * The morning affirmation, scheduled the same way as the reminder: when the
   * switch or the frequency moves, when the language does (the notification
   * speaks it), and once on opening. A refused permission turns the switch
   * back off, for the reason the reminder's does.
   */
  const { affirmationsOn } = props.settings;
  // A pick made, or its period over, moves the mornings that are still wanted.
  const quietUntil = flow.keptAffirmation?.until.getTime() ?? null;

  useEffect(() => {
    if (!affirmationsOn) {
      void container.affirmationReminders.cancel();

      return;
    }

    // Until the store answers, the mornings already set stay as they are.
    if (affirmationFrequency === null) {
      return;
    }

    void container.affirmationReminders
      .schedule({
        frequency: affirmationFrequency,
        text: { title: t('affirmation.notifyTitle'), body: t('affirmation.notifyBody') },
        from: container.clock.now(),
        quietUntil: quietUntil === null ? null : new Date(quietUntil),
      })
      .then((scheduled) => {
        if (!scheduled) {
          onSettingsChange({ ...settingsRef.current, affirmationsOn: false });
        }
      });
  }, [
    affirmationFrequency,
    affirmationsOn,
    container.affirmationReminders,
    container.clock,
    onSettingsChange,
    quietUntil,
    t,
  ]);

  /*
   * The sealed letter's morning, set again on opening and when the language
   * moves, as the reminder's is. A phone moved to with Apple's own transfer
   * or an iCloud restore brings the letter but not the notification the old
   * phone scheduled (owner's word, 2026-12-17: the letter has to come back
   * whole on a new phone). Setting it replaces the one already there, and
   * without permission nothing is asked for.
   */
  useEffect(() => {
    void container.renewLetterNotice
      .execute((letter) => letterNoticeText(letter.writtenAt, locale, t))
      .catch(() => false);
  }, [container.renewLetterNotice, locale, t]);

  // A tap on the affirmation opens the cards, on a letter's morning the letter, the tap that launched the app included.
  useEffect(
    () => container.notificationTaps.listen({ affirmation: flow.openAffirmation, letter: flow.openDueLetter }),
    [container.notificationTaps, flow.openAffirmation, flow.openDueLetter],
  );

  /*
   * The backup (owner's word, 2026-11-23): one ZIP with the journal to read
   * anywhere, every kept voice beside it, and the copy Vidlun restores from.
   * Packing a year of recordings takes a while on a phone, so the profile's
   * line says how far it is, and a second tap while it runs does nothing.
   */
  const [backupProgress, setBackupProgress] = useState<BackupProgress | null>(null);
  const backingUp = useRef(false);

  /*
   * The day of the last backup handed over, for the profile's line (owner's
   * word, 2026-11-19). A sheet closed without sharing leaves it as it was.
   */
  const [lastBackup, setLastBackup] = useState<Date | null>(null);

  useEffect(() => {
    void container.backupLedger
      .last()
      .then(setLastBackup)
      .catch(() => undefined);
  }, [container.backupLedger]);

  const backUp = useCallback(() => {
    if (backingUp.current) {
      return;
    }

    backingUp.current = true;
    setBackupProgress({ done: 0, total: 0 });

    void (async () => {
      try {
        const now = container.clock.now();
        const backup = await container.backUpJournal.execute(
          {
            labelOf: (id) => emotionLabel(id, t),
            dayOf: (date) =>
              date.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
            timeOf: (date) => date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
            folderName: t('export.folder', { date: exportDay(now, locale) }),
            journalName: t('export.journalFile'),
            voiceLabel: t('export.voice'),
          },
          (done, total) => {
            setBackupProgress({ done, total });
          },
          moodColours,
        );

        setBackupProgress(null);

        if (backup === null) {
          Alert.alert(t('profile.exportEmpty'));

          return;
        }

        if (await container.fileSharer.shareFile(backup.uri)) {
          const at = container.clock.now();

          setLastBackup(at);
          await container.backupLedger.record(at);
        }
      } catch {
        setBackupProgress(null);
        Alert.alert(t('profile.backupFailedTitle'), t('profile.backupFailedBody'));
      } finally {
        backingUp.current = false;
      }
    })();
  }, [container, locale, moodColours, t]);

  /*
   * The backup coming home, with its voice when it carries one and keeping
   * recordings is on. Cancelling the picker is silence; an unreadable file
   * is told apart from an empty result, because "nothing new" and "could not
   * read it" call for opposite feelings.
   */
  const { settings } = props;
  const restoreJournal = useCallback(() => {
    void (async () => {
      try {
        const outcome = await container.restoreJournal.execute(settings.keepRecordings, settings.moodColours);

        if (outcome === null) {
          return;
        }

        if (outcome.moodColours !== null) {
          changeSettings({ ...settings, moodColours: outcome.moodColours });
        }

        // What came back shows at once, and its voices are measured; it used to wait for a relaunch.
        flow.reloadHome();
        flow.measureVoices();
        // A sealed letter that came back gets its morning on this phone too.
        void container.renewLetterNotice
          .execute((letter) => letterNoticeText(letter.writtenAt, locale, t))
          .catch(() => false);
        Alert.alert(t('profile.restoredTitle'), restoredMessage(outcome, t));
      } catch {
        Alert.alert(t('profile.importBadTitle'), t('profile.importBadBody'));
      }
    })();
  }, [changeSettings, container, flow.measureVoices, flow.reloadHome, locale, settings, t]);

  /*
   * "Record in Vidlun" from a widget, Siri, the Control Center or the Action
   * Button arrives as a URL and waits for the journal to be open: not over
   * onboarding, not in the middle of a card.
   */
  useRecordLink({
    ready: props.settings.hasOnboarded && flow.stage.kind === 'idle',
    onRecord: flow.startRecording,
  });

  /*
   * Entries saved without Vidlun's answer are listened to each time the app
   * comes back to the front; the hook does the first pass on open. Home is
   * read again then too: a phone left with Vidlun open overnight comes back
   * on a new day, and the link to tell about yesterday, the streak and the
   * week strip were worked out for the old one. The App Store is asked again
   * whether a newer version is out, no more than every few hours.
   */
  useEffect(() => {
    const watch = onReturnFromBackground(() => {
      flow.hearUnheard();
      flow.measureVoices();
      flow.reloadHome();
      flow.checkForUpdate();
    });

    return () => {
      watch.remove();
    };
  }, [flow.hearUnheard, flow.measureVoices, flow.reloadHome, flow.checkForUpdate]);

  /*
   * The speech model goes when the app leaves the front, and when the system
   * says memory is short: a third of a gigabyte held in the background makes
   * Vidlun the first app iOS kills, month playback included. The next take
   * opens it again while the person is still speaking.
   */
  useEffect(() => {
    const leaving = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        void container.transcribeTake.release();
      }
    });
    const short = AppState.addEventListener('memoryWarning', () => {
      void container.transcribeTake.release();
    });

    return () => {
      leaving.remove();
      short.remove();
    };
  }, [container.transcribeTake]);
  /*
   * The splash lifts when the journal is open — settings read, entries read —
   * but never before MIN_SPLASH_MS, so a fast phone gets a beat rather than a
   * blink. A launch that is still not open at SPLASH_GIVES_UP_MS stops
   * pretending to load and offers the retry instead.
   */
  const [splash, setSplash] = useState<'loading' | 'failed' | 'leaving' | 'gone'>('loading');
  const splashShownAt = useRef(container.clock.now().getTime());
  const ready = settingsLoaded && flow.home !== null;

  useEffect(() => {
    if (splash !== 'loading') {
      return;
    }

    if (ready) {
      const shown = container.clock.now().getTime() - splashShownAt.current;
      const lift = setTimeout(() => {
        setSplash('leaving');
      }, Math.max(0, MIN_SPLASH_MS - shown));

      return () => {
        clearTimeout(lift);
      };
    }

    const giveUp = setTimeout(() => {
      setSplash('failed');
    }, SPLASH_GIVES_UP_MS);

    return () => {
      clearTimeout(giveUp);
    };
  }, [container.clock, ready, splash]);

  const { reloadHome } = flow;

  /*
   * The journal's lock (owner's word, 2026-11-20). The door stands over every
   * screen except a take in progress: a recording started from a widget, Siri,
   * the Control Center or the Action Button goes ahead without Face ID and
   * shows only what was just said, and the door is back once it is saved or
   * let go. Face ID is asked for by itself a beat after the door appears —
   * never under the splash, and late enough that a widget's take, which
   * arrives in the same moment, gets there first and no prompt lands on top
   * of a recording.
   */
  const lockNow = useCallback(() => container.clock.now().getTime(), [container.clock]);
  const lockPrompt = useMemo(
    () => ({ reason: t('lock.reason'), cancel: t('lock.cancel'), fallback: t('lock.fallback') }),
    [t],
  );
  const lock = useJournalLock({
    on: props.settings.journalLock,
    lock: container.screenLock,
    prompt: lockPrompt,
    now: lockNow,
  });
  const doorShown =
    settingsLoaded &&
    props.settings.hasOnboarded &&
    !lock.open &&
    !opensWhileLocked(flow.stage.kind);
  const { tryOpen, returns } = lock;
  const away = useAway();
  const cover = useMemo(() => ({ away, shut: doorShown }), [away, doorShown]);

  useEffect(() => {
    if (!doorShown || splash !== 'gone') {
      return undefined;
    }

    const asking = setTimeout(() => {
      if (AppState.currentState === 'active') {
        tryOpen();
      }
    }, ASK_FOR_FACE_AFTER_MS);

    return () => {
      clearTimeout(asking);
    };
  }, [doorShown, splash, tryOpen, returns]);

  const enableLock = useCallback(
    () =>
      lock.enable((method) => {
        const name = t(LOCK_NAMES[method]);

        Alert.alert(
          t('profile.lockUnavailableTitle', { method: name }),
          method === 'passcode'
            ? t('profile.lockUnavailablePasscodeBody')
            : t('profile.lockUnavailableBody', { method: name }),
        );
      }),
    [lock, t],
  );

  const splashGone = useCallback(() => {
    setSplash('gone');
  }, []);

  const retryOpening = useCallback(() => {
    splashShownAt.current = container.clock.now().getTime();
    setSplash('loading');
    setSettingsLoaded(false);
    void container.settings.read().then((read) => {
      onSettingsChange(read);
      setSettingsLoaded(true);
    });
    reloadHome();
  }, [container.clock, container.settings, onSettingsChange, reloadHome]);

  /*
   * The day, not the moment. A new Date on every render was a new prop for
   * every journal card under an opened entry, each formatting its date again
   * (performance review, 2026-11-26). It moves on with the first render of
   * a new day; a return to the front renders the app again.
   */
  const now = container.clock.now();
  const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  // Keyed on the day alone: `now` changes every render and is read only when the day does.
  const today = useMemo(() => new Date(now.getTime()), [dayKey]);

  const screen = !props.settings.hasOnboarded ? (
    <OnboardingScreen
      t={t}
      locale={locale}
      onAskMicrophone={() => container.microphonePermission.request()}
      onDone={() => changeSettings({ ...props.settings, hasOnboarded: true })}
    />
  ) : (
    <CaptureFlowScreen
      flow={flow}
      vocabulary={container.vocabulary}
      locale={locale}
      today={today}
      t={t}
      settings={props.settings}
      onSettingsChange={changeSettings}
      entitlement={entitlement}
      trialEndsAt={trialEndsAt}
      selling={container.selling}
      onBackUp={backUp}
      backupProgress={backupProgress}
      lastBackup={lastBackup}
      onRestore={restoreJournal}
      onFeedback={(text) => container.feedback.send(text)}
      affirmationSharing={container}
      inUkraine={container.inUkraine}
      lockMethod={lock.method}
      onEnableLock={enableLock}
    />
  );

  return (
    /* The next screen is already under the splash, so leaving is a crossfade. */
    <View style={{ flex: 1 }}>
      <CoverContext.Provider value={cover}>{screen}</CoverContext.Provider>
      {doorShown ? <LockScreen method={lock.method} t={t} onUnlock={tryOpen} /> : null}
      {splash === 'gone' ? null : (
        <SplashOverlay
          phase={splash}
          t={t}
          onRetry={retryOpening}
          onGone={splashGone}
        />
      )}
    </View>
  );
}

/**
 * Runs `then` each time the app comes back from the background, and not on
 * the other returns to 'active': the Face ID prompt, Control Center, the
 * notification shade, a purchase sheet or a call banner each make the app
 * inactive for a moment, and each used to rerun the whole return — late
 * analyses, voice measuring, home — twice per real return with the journal
 * lock on (battery review, 2026-11-26).
 */
function onReturnFromBackground(then: () => void): { remove(): void } {
  let away = AppState.currentState === 'background';

  return AppState.addEventListener('change', (state) => {
    if (state === 'background') {
      away = true;
    } else if (state === 'active' && away) {
      away = false;
      then();
    }
  });
}

/**
 * The model rides inside the app, so this is a lookup rather than a wait.
 * A build made without the file — a development build that skipped
 * `scripts/fetch-model.sh` — types instead of listening, and says nothing
 * else about it: the plugin that bundles the file refuses a release build
 * without it.
 */
function useTranscription(locale: Locale): ITranscriptionService {
  /*
   * One service for the app's whole life, reading the language as it is now.
   * It used to be built again for every language — at launch on any phone
   * not set to Ukrainian, and on a switch in Me — and each rebuild took the
   * whole container with it: a second copy of the model the old one never
   * let go, and every background job running twice side by side (memory
   * review, 2026-11-26).
   */
  const language = useRef(locale);

  language.current = locale;

  return useMemo(() => {
    const uri = bundledModelUri();

    if (uri === null) {
      return new ManualTranscriptionService();
    }

    const open = SPEECH_MODEL.engine === 'parakeet' ? openParakeetEngine(uri) : openSpeechEngine(uri);

    return new OnDeviceTranscriptionService(open, () => language.current);
  }, []);
}

/**
 * The curtain over the app-switcher snapshot. iOS photographs the screen the
 * moment the app resigns active — before backgrounding, before any relock —
 * so whatever is on screen at that instant is what strangers flip past in
 * the switcher. This blurs it, the way a journal deserves; with the lock on
 * it is the name on the canvas instead, the door without its key, since a
 * blur still shows the shape of the page.
 */
function PrivacyCurtain(props: { readonly locked: boolean }): React.JSX.Element | null {
  const theme = useTheme();
  const [resting, setResting] = useState(AppState.currentState !== 'active');

  useEffect(() => {
    const watch = AppState.addEventListener('change', (state) => {
      setResting(state !== 'active');
    });

    return () => {
      watch.remove();
    };
  }, []);

  if (!resting) {
    return null;
  }

  if (props.locked) {
    return <LockCover />;
  }

  return (
    <BlurView
      intensity={60}
      tint={theme.isDark ? 'dark' : 'light'}
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    />
  );
}

/**
 * The clock and the battery follow the app's own theme, not the phone's:
 * "auto" asked the system, and a phone in dark mode painted white digits
 * onto the app's cream canvas.
 */
function ThemedStatusBar(): React.JSX.Element {
  const theme = useTheme();

  return <StatusBar style={theme.isDark ? 'light' : 'dark'} />;
}

/** Shown when the api key is missing, which is a developer state, not a user one. */
function SetupNeeded(props: { readonly detail: string }): React.JSX.Element {
  return (
    <Screen centered>
      <AppText variant="body" align="center">
        {props.detail}
      </AppText>
    </Screen>
  );
}

/**
 * What came back, in words: the entries, and the voices with them when any
 * returned. "Nothing new" stays its own sentence.
 */
/**
 * The day in the export's name, as people write it: "19.11.2026" in
 * Ukrainian, and the unambiguous "2026-11-19" in English, where a slash
 * could not go into a file name anyway.
 */
function exportDay(date: Date, locale: Locale): string {
  const two = (value: number): string => String(value).padStart(2, '0');
  const day = two(date.getDate());
  const month = two(date.getMonth() + 1);

  return locale === 'uk'
    ? `${day}.${month}.${String(date.getFullYear())}`
    : `${String(date.getFullYear())}-${month}-${day}`;
}

function restoredMessage(outcome: RestoreOutcome, t: Translate): string {
  if (outcome.imported === 0 && outcome.recordings === 0) {
    return t('profile.restoredNothing');
  }

  const entries = t('profile.restoredBody', { n: outcome.imported, skipped: outcome.skipped });

  return outcome.recordings === 0
    ? entries
    : `${entries}\n${t('profile.restoredVoices', { n: outcome.recordings })}`;
}
