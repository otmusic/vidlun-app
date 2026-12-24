import type { MoodEntry } from '../../domain/entities/MoodEntry';
import type { IClock } from '../../domain/ports/IClock';
import type { IMoodEntryRepository } from '../../domain/ports/IMoodEntryRepository';
import type { IRecordingStore } from '../../domain/ports/IRecordingStore';
import type { DailyMood } from './GetWeekSummary';

/** The entry a year ago today, and its voice where it was kept. */
export interface YearEcho {
  readonly entry: MoodEntry;
  readonly recordingUri: string | null;
}

export interface HomeView {
  /** Newest first. */
  readonly recentEntries: readonly MoodEntry[];
  readonly streakDays: number;
  /**
   * The last seven days ending today, oldest first — a rolling window rather
   * than a calendar week, because the strip is about the run a person is on
   * and a Monday would reset it to almost nothing every seven days.
   */
  readonly week: readonly DailyMood[];
  /**
   * The entry written a month ago today, if one exists — the day's last one,
   * its freshest words. Null on most days, which is what keeps the card an
   * event rather than furniture.
   */
  readonly echo: MoodEntry | null;
  /**
   * The entry written a year ago today, with its recording when the phone
   * still has it. The one thing a text journal cannot do: hearing yourself
   * a year back is not the same as reading it.
   */
  readonly yearEcho: YearEcho | null;
  /**
   * Whether home offers to say something about yesterday: only over a real
   * hole, an empty yesterday in a journal that already existed before it.
   */
  readonly offersYesterday: boolean;
  /** How many entries are dated today, a reply to a letter among them: the free version's daily count. */
  readonly writtenToday: number;
}

/** A streak longer than this stops being a number anyone reads. */
const STREAK_WINDOW_DAYS = 365;

const WEEK_DAYS = 7;

export class GetHomeView {
  constructor(
    private readonly repository: IMoodEntryRepository,
    private readonly clock: IClock,
    private readonly recordings: IRecordingStore,
    /**
     * Everything written, for the daily count: the journal leaves out the
     * replies to letters (2026-12-22), and they would otherwise be a way
     * around two entries a day.
     */
    private readonly written: Pick<IMoodEntryRepository, 'findBetween'> = repository,
  ) {}

  async execute(recentLimit: number): Promise<HomeView> {
    const today = startOfDay(this.clock.now());
    const [recentEntries, window, echo, yearEcho, writtenToday] = await Promise.all([
      this.repository.findRecent(recentLimit),
      this.repository.findBetween(addDays(today, -STREAK_WINDOW_DAYS), addDays(today, 1)),
      this.findEcho(today),
      this.findYearEcho(today),
      this.written.findBetween(today, addDays(today, 1)),
    ]);

    return {
      recentEntries,
      streakDays: countStreak(window, today),
      week: buildWeek(window, today),
      echo,
      yearEcho,
      offersYesterday: offersYesterday(window, today),
      writtenToday: writtenToday.length,
    };
  }

  /**
   * The same day a year back — the day's last entry, as the monthly echo
   * does. The 29th of February has no such day most years, and then there
   * is honestly nothing to echo.
   */
  private async findYearEcho(today: Date): Promise<YearEcho | null> {
    const target = new Date(today.getFullYear() - 1, today.getMonth(), today.getDate());

    if (target.getDate() !== today.getDate()) {
      return null;
    }

    const entry = (await this.repository.findBetween(target, addDays(target, 1)))[0];

    if (entry === undefined) {
      return null;
    }

    return { entry, recordingUri: await this.recordings.find(entry.id) };
  }

  /**
   * A calendar month back, same day of the month. On days the previous month
   * never had — the 31st of March looking for the 31st of February — there is
   * honestly no "a month ago today", and the answer is silence rather than
   * the nearest neighbour.
   */
  private async findEcho(today: Date): Promise<MoodEntry | null> {
    const target = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());

    if (target.getDate() !== today.getDate()) {
      return null;
    }

    const thatDay = await this.repository.findBetween(target, addDays(target, 1));

    // Newest first from the repository; the day's last entry speaks for it.
    return thatDay[0] ?? null;
  }
}

/**
 * Oldest first, so the strip reads left to right into today. A day with no
 * entry carries a null mood rather than a zero: an untracked day is not a bad
 * day, and the difference has to survive all the way to the screen.
 */
function buildWeek(entries: readonly MoodEntry[], today: Date): readonly DailyMood[] {
  return Array.from({ length: WEEK_DAYS }, (_unused, offset) => {
    const date = addDays(today, offset - (WEEK_DAYS - 1));
    const onThisDay = entries.filter((entry) => dayKey(entry.createdAt) === dayKey(date));

    return {
      date,
      topEmotionId: topEmotion(onThisDay),
      averageMood: averageMood(onThisDay),
      entryCount: onThisDay.length,
    };
  });
}

/** The most-named emotion of the day; the later entry wins a tie. */
function topEmotion(entries: readonly MoodEntry[]): string | null {
  const counts = new Map<string, number>();

  for (const entry of entries) {
    for (const id of entry.emotionIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }

  let best: string | null = null;
  let bestCount = 0;

  for (const [id, count] of counts) {
    if (count >= bestCount) {
      best = id;
      bestCount = count;
    }
  }

  return best;
}

/** Over the entries that said how the day was; null when none of them did. */
function averageMood(entries: readonly MoodEntry[]): number | null {
  const scored = entries.filter((entry) => entry.mood !== null);

  if (scored.length === 0) {
    return null;
  }

  const total = scored.reduce((sum, entry) => sum + (entry.mood?.value ?? 0), 0);

  return Math.round((total / scored.length) * 10) / 10;
}

/**
 * Consecutive days ending today or yesterday. Yesterday still counts so the
 * streak does not appear broken all morning before the day's entry exists —
 * losing it to a clock rather than to a missed day would be a lie.
 */
function countStreak(entries: readonly MoodEntry[], today: Date): number {
  const days = new Set(entries.map((entry) => dayKey(entry.createdAt)));
  let cursor = days.has(dayKey(today)) ? today : addDays(today, -1);

  if (!days.has(dayKey(cursor))) {
    return 0;
  }

  let streak = 0;

  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  return streak;
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/**
 * An empty yesterday is a day someone missed only if the journal was already
 * there. On the first day, or in a journal with nothing in it yet, the app was
 * simply not on the phone yesterday, and offering to fill that day reads as a
 * reproach for a day that never belonged to it (owner's word, 2026-09-30).
 *
 * Read from the same year the streak reads: a journal left alone for longer
 * than that starts over quietly too.
 */
function offersYesterday(entries: readonly MoodEntry[], today: Date): boolean {
  const yesterday = addDays(today, -1);
  const yesterdayHasEntry = entries.some(
    (entry) => entry.createdAt >= yesterday && entry.createdAt < today,
  );
  const journalBeganEarlier = entries.some((entry) => entry.createdAt < yesterday);

  return !yesterdayHasEntry && journalBeganEarlier;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number): Date {
  const shifted = new Date(date.getTime());

  shifted.setDate(shifted.getDate() + days);

  return shifted;
}
