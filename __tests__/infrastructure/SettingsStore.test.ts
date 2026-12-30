import { DEFAULT_MOOD_COLOURS } from '@/domain/entities/MoodColours';
import { NEW_FEATURES } from '@/domain/entities/NewFeature';
import { DEFAULT_SETTINGS } from '@/domain/ports/ISettings';
import { SettingsStore } from '@/infrastructure/settings/SettingsStore';
import { InMemoryKeyValueStore } from './fakes';

function setup(detected: 'uk' | 'en' = 'uk') {
  const store = new InMemoryKeyValueStore();

  return { store, subject: new SettingsStore(store, () => detected) };
}

describe('SettingsStore', () => {
  it('keeps recordings on a fresh install, because that is what makes the journal work', async () => {
    const { subject } = setup();

    expect(await subject.read()).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.keepRecordings).toBe(true);
  });

  it('takes the language from the phone on a first run', async () => {
    const { subject } = setup('en');

    expect((await subject.read()).locale).toBe('en');
  });

  it('leaves a chosen language alone when the phone disagrees', async () => {
    const { store, subject } = setup('en');
    await store.setItem('vidlun.settings', JSON.stringify({ locale: 'uk' }));

    // Someone who picked a language keeps it. Changing the phone's language
    // must not quietly change theirs back.
    expect((await subject.read()).locale).toBe('uk');
  });

  it('reads back what it wrote', async () => {
    const { subject } = setup();

    await subject.write({
      keepRecordings: false,
      locale: 'en',
      theme: 'dark',
      hasOnboarded: true,
      reminderOn: true,
      reminderHour: 22,
      reminderMinute: 30,
      monthCardClosed: '2026-09',
      updateLineClosed: '1.9',
      affirmationsOn: true,
      affirmationFrequency: 'monthly',
      journalLock: true,
      moodChart: 'line',
      moodColours: { worn: 'own', own: ['plum', 'denim', 'lavender', 'sky', 'yellow'], names: ['', '', '', 'Great', ''] },
      seenFeatures: ['futureLetter'],
    });

    expect(await subject.read()).toEqual({
      keepRecordings: false,
      locale: 'en',
      theme: 'dark',
      hasOnboarded: true,
      reminderOn: true,
      reminderHour: 22,
      reminderMinute: 30,
      monthCardClosed: '2026-09',
      updateLineClosed: '1.9',
      affirmationsOn: true,
      affirmationFrequency: 'monthly',
      journalLock: true,
      moodChart: 'line',
      moodColours: { worn: 'own', own: ['plum', 'denim', 'lavender', 'sky', 'yellow'], names: ['', '', '', 'Great', ''] },
      seenFeatures: ['futureLetter'],
    });
  });

  it('lets go of the retired ask-first switch in a stored record', async () => {
    const { store, subject } = setup();
    await store.setItem(
      'vidlun.settings',
      JSON.stringify({ keepRecordings: true, locale: 'uk', hasOnboarded: true, asksFirst: false }),
    );

    // The question is always asked now; a switch someone turned off before
    // it went must not linger in what the app reads back.
    expect(await subject.read()).not.toHaveProperty('asksFirst');
  });

  it('does not wake the old lock a phone still carries from 1.3', async () => {
    const { store, subject } = setup();
    await store.setItem(
      'vidlun.settings',
      JSON.stringify({ keepRecordings: true, locale: 'uk', hasOnboarded: true, appLock: true }),
    );

    // The lock went in 1.4 (owner's word, 2026-10-13) and came back under a
    // new name (2026-11-20); someone who had the old one on and forgot it
    // must not find their journal shut after an update.
    const read = await subject.read();

    expect(read).not.toHaveProperty('appLock');
    expect(read.journalLock).toBe(false);
  });

  it('calls nothing new on a fresh install, where everything is', async () => {
    const { subject } = setup();

    expect((await subject.read()).seenFeatures).toEqual(NEW_FEATURES);
  });

  it('takes a record from before the update for someone who has seen none of the new things', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ locale: 'uk', hasOnboarded: true }));

    expect((await subject.read()).seenFeatures).toEqual([]);
  });

  it('forgets a thing that is no longer pointed out', async () => {
    const { store, subject } = setup();
    await store.setItem(
      'vidlun.settings',
      JSON.stringify({ hasOnboarded: true, seenFeatures: ['oldThing', 'futureLetter', 7] }),
    );

    expect((await subject.read()).seenFeatures).toEqual(['futureLetter']);
  });

  it('falls back to defaults rather than failing on an unreadable file', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', 'not json');

    expect(await subject.read()).toEqual(DEFAULT_SETTINGS);
  });

  it('fills in a setting the stored file predates', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ locale: 'en' }));

    expect(await subject.read()).toEqual({
      keepRecordings: true,
      locale: 'en',
      theme: 'system',
      reminderOn: false,
      reminderHour: 21,
      reminderMinute: 0,
      hasOnboarded: false,
      monthCardClosed: null,
      updateLineClosed: null,
      affirmationsOn: false,
      affirmationFrequency: 'weekly',
      journalLock: false,
      moodChart: 'bars',
      moodColours: DEFAULT_MOOD_COLOURS,
      seenFeatures: [],
    });
  });

  it('has not onboarded anyone on a fresh install', async () => {
    const { subject } = setup();

    expect((await subject.read()).hasOnboarded).toBe(false);
  });

  it('refuses a locale it does not have', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ locale: 'fr' }));

    expect((await subject.read()).locale).toBe(DEFAULT_SETTINGS.locale);
  });

  it('keeps following the phone until someone picks a theme', async () => {
    const { subject } = setup();

    expect((await subject.read()).theme).toBe('system');
  });

  it('keeps a chosen theme, which is what makes it a choice', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ theme: 'light' }));

    expect((await subject.read()).theme).toBe('light');
  });

  it('ignores a theme it does not recognise rather than rendering nothing', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ theme: 'sepia' }));

    expect((await subject.read()).theme).toBe('system');
  });

  it('refuses a stored clock reading that is not one', async () => {
    const { store, subject } = setup();
    await store.setItem(
      'vidlun.settings',
      JSON.stringify({ reminderHour: 47, reminderMinute: -3 }),
    );

    // Out of range is damage, not a preference, and a reminder at 47:00 would
    // simply never fire.
    const settings = await subject.read();

    expect(settings.reminderHour).toBe(21);
    expect(settings.reminderMinute).toBe(0);
  });

  it('hides no month card it cannot read as a month', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ monthCardClosed: 'September' }));

    // A closed card is one named month; anything else must not hide a card.
    expect((await subject.read()).monthCardClosed).toBeNull();
  });

  it('keeps the update line closed only for a version it can read', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ updateLineClosed: 'latest' }));

    // A closed line belongs to one store version; anything else must not hide it.
    expect((await subject.read()).updateLineClosed).toBeNull();
  });

  it('opens the mood chart as bars until someone switches it', async () => {
    const { subject } = setup();

    expect((await subject.read()).moodChart).toBe('bars');
  });

  it('reads a mood chart view it does not know as bars', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ moodChart: 'pie' }));

    expect((await subject.read()).moodChart).toBe('bars');
  });

  it("keeps the person's own mood colours while the app's are worn", async () => {
    const { subject } = setup();
    const own = ['plum', 'denim', 'lavender', 'sky', 'yellow'] as const;

    const names = ['', '', '', 'Great', ''] as const;

    await subject.write({ ...DEFAULT_SETTINGS, moodColours: { worn: 'default', own, names } });

    expect((await subject.read()).moodColours).toEqual({ worn: 'default', own, names });
  });

  it('reads mood colours stored before names as having none', async () => {
    const { store, subject } = setup();
    const own = ['plum', 'denim', 'lavender', 'sky', 'yellow'];

    await store.setItem('vidlun.settings', JSON.stringify({ moodColours: { worn: 'own', own } }));

    expect((await subject.read()).moodColours).toEqual({ worn: 'own', own, names: ['', '', '', '', ''] });
  });

  it('keeps the mood names it can read, tidied, and leaves the rest to the app', async () => {
    const { store, subject } = setup();
    const own = ['plum', 'denim', 'lavender', 'sky', 'yellow'];

    await store.setItem(
      'vidlun.settings',
      JSON.stringify({ moodColours: { worn: 'own', own, names: [7, '  So-so ', null, 'a'.repeat(30)] } }),
    );

    expect((await subject.read()).moodColours.names).toEqual(['', 'So-so', '', 'a'.repeat(16), '']);
  });

  it("goes back to the app's mood colours when the stored ones cannot be read", async () => {
    const { store, subject } = setup();

    for (const moodColours of ['plum', null, { worn: 'own' }, { worn: 'own', own: ['plum', 'plum'] }]) {
      await store.setItem('vidlun.settings', JSON.stringify({ moodColours }));

      expect((await subject.read()).moodColours).toEqual(DEFAULT_MOOD_COLOURS);
    }
  });

  it('reads an affirmation frequency it does not know as weekly', async () => {
    const { store, subject } = setup();
    await store.setItem('vidlun.settings', JSON.stringify({ affirmationFrequency: 'hourly' }));

    expect((await subject.read()).affirmationFrequency).toBe('weekly');
  });
});
