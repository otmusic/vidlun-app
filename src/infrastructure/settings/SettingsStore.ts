import { DEFAULT_MOOD_COLOURS, isMoodPalette, type MoodColours } from '../../domain/entities/MoodColours';
import { NEW_FEATURES, type NewFeature } from '../../domain/entities/NewFeature';
import type { AffirmationFrequency } from '../../domain/ports/IAffirmationReminders';
import {
  DEFAULT_SETTINGS,
  type ISettingsStore,
  type Settings,
} from '../../domain/ports/ISettings';
import type { IKeyValueStore } from '../persistence/IKeyValueStore';

// Renaming a key strands the data behind it; see ENTRY_KEY_PREFIX.
const KEY = 'vidlun.settings';

export class SettingsStore implements ISettingsStore {
  constructor(
    private readonly store: IKeyValueStore,
    /**
     * Only consulted on a first run. Once someone has settings of their own,
     * changing the phone's language must not silently change theirs back.
     */
    private readonly detect: () => Settings['locale'] = () => DEFAULT_SETTINGS.locale,
  ) {}

  async read(): Promise<Settings> {
    const raw = await this.store.getItem(KEY);

    if (raw === null) {
      const locale = this.detect();

      return { ...DEFAULT_SETTINGS, locale };
    }

    try {
      const parsed: unknown = JSON.parse(raw);

      return merge(parsed);
    } catch {
      // Unreadable settings are not worth a failure: the defaults are a
      // working app, and the next write repairs the file.
      return DEFAULT_SETTINGS;
    }
  }

  async write(settings: Settings): Promise<void> {
    await this.store.setItem(KEY, JSON.stringify(settings));
  }
}

/** Field by field, so a setting added later reads as its default rather than undefined. */
function merge(parsed: unknown): Settings {
  if (typeof parsed !== 'object' || parsed === null) {
    return DEFAULT_SETTINGS;
  }

  const record = parsed as Record<string, unknown>;
  const locale = record['locale'];
  const theme = record['theme'];

  return {
    keepRecordings:
      typeof record['keepRecordings'] === 'boolean'
        ? record['keepRecordings']
        : DEFAULT_SETTINGS.keepRecordings,
    locale: locale === 'en' || locale === 'uk' ? locale : DEFAULT_SETTINGS.locale,
    theme:
      theme === 'light' || theme === 'dark' || theme === 'system'
        ? theme
        : DEFAULT_SETTINGS.theme,
    hasOnboarded:
      typeof record['hasOnboarded'] === 'boolean'
        ? record['hasOnboarded']
        : DEFAULT_SETTINGS.hasOnboarded,
    reminderOn:
      typeof record['reminderOn'] === 'boolean'
        ? record['reminderOn']
        : DEFAULT_SETTINGS.reminderOn,
    reminderHour: hourOr(record['reminderHour'], DEFAULT_SETTINGS.reminderHour),
    reminderMinute: minuteOr(record['reminderMinute'], DEFAULT_SETTINGS.reminderMinute),
    monthCardClosed: monthOr(record['monthCardClosed']),
    updateLineClosed: versionOr(record['updateLineClosed']),
    affirmationsOn:
      typeof record['affirmationsOn'] === 'boolean'
        ? record['affirmationsOn']
        : DEFAULT_SETTINGS.affirmationsOn,
    affirmationFrequency: frequencyOr(record['affirmationFrequency']),
    journalLock:
      typeof record['journalLock'] === 'boolean'
        ? record['journalLock']
        : DEFAULT_SETTINGS.journalLock,
    moodChart: chartOr(record['moodChart']),
    moodColours: coloursOr(record['moodColours']),
    seenFeatures: featuresOr(record['seenFeatures']),
  };
}

/** A stored clock reading that is out of range is not a preference, it is damage. */
function hourOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 23
    ? value
    : fallback;
}

/** A closed month is a "YYYY-MM" or nothing; anything else hides no card. */
function monthOr(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : null;
}

function frequencyOr(value: unknown): AffirmationFrequency {
  return value === 'daily' || value === 'weekly' || value === 'monthly'
    ? value
    : DEFAULT_SETTINGS.affirmationFrequency;
}

/** A closed update line is a dotted version or nothing; anything else hides no line. */
function versionOr(value: unknown): string | null {
  return typeof value === 'string' && /^\d+(\.\d+)*$/.test(value) ? value : null;
}

function chartOr(value: unknown): Settings['moodChart'] {
  return value === 'bars' || value === 'line' ? value : DEFAULT_SETTINGS.moodChart;
}

/** Own colours that cannot be read are the app's: five moods with a colour missing is no palette. */
function coloursOr(value: unknown): MoodColours {
  if (typeof value !== 'object' || value === null) {
    return DEFAULT_MOOD_COLOURS;
  }

  const record = value as Record<string, unknown>;
  const own = record['own'];

  return isMoodPalette(own) ? { worn: record['worn'] === 'own' ? 'own' : 'default', own } : DEFAULT_MOOD_COLOURS;
}

/** Absent in a record from before the update, which is what makes the new things new there. */
function featuresOr(value: unknown): readonly NewFeature[] {
  return Array.isArray(value) ? NEW_FEATURES.filter((feature) => value.includes(feature)) : [];
}

function minuteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 59
    ? value
    : fallback;
}
