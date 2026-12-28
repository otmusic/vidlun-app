import { ENVELOPE_NAME, readEnvelope, writeEnvelope } from '@/infrastructure/files/backupEnvelope';
import { toStoredLetter } from '@/infrastructure/persistence/futureLetterMapper';
import { UnreadableExportError } from '@/infrastructure/persistence/JournalCodec';
import type { FutureLetter } from '@/domain/entities/FutureLetter';
import type { MoodColours } from '@/domain/entities/MoodColours';

const JOURNAL = JSON.stringify({ app: 'vidlun', format: 1, exportedAt: '2026-11-23T10:00:00.000Z', entries: [] });

describe('the hidden file a backup restores from', () => {
  it('is hidden from Files and Finder by its name', () => {
    expect(ENVELOPE_NAME.startsWith('.')).toBe(true);
  });

  it('carries the journal unchanged and where each voice sits', () => {
    const text = writeEnvelope(JOURNAL, new Map([['entry-1', 'audio/2026-11-18 21-10.m4a']]));

    expect(readEnvelope(text)).toEqual({
      json: JOURNAL,
      voices: [{ entryId: 'entry-1', path: 'audio/2026-11-18 21-10.m4a' }],
      letters: [],
      letterVoices: [],
      moodColours: null,
    });
  });

  it('reads a journal with no voices', () => {
    expect(readEnvelope(writeEnvelope(JOURNAL, new Map()))).toEqual({
      json: JOURNAL,
      voices: [],
      letters: [],
      letterVoices: [],
      moodColours: null,
    });
  });

  it('leaves text that is not one to the codec, such as a backup from before 1.10', () => {
    expect(readEnvelope(JOURNAL)).toBeNull();
    expect(readEnvelope('not json at all')).toBeNull();
    expect(readEnvelope('[1, 2]')).toBeNull();
  });

  it('refuses one made by a newer version rather than guessing at it', () => {
    const newer = JSON.stringify({ kind: 'vidlun-backup', version: 99, journal: {}, voices: {} });

    expect(() => readEnvelope(newer)).toThrow(UnreadableExportError);
  });

  // A recording is filed under its entry's id: neither the id nor the path may lead out of the backup.
  it('drops a voice whose path or entry id could reach outside the backup', () => {
    const text = JSON.stringify({
      kind: 'vidlun-backup',
      version: 1,
      journal: {},
      voices: {
        kept: 'audio/kept.m4a',
        climbing: '../outside.m4a',
        rooted: '/etc/hosts',
        hidden: 'audio/../../x.m4a',
        '../escape': 'audio/fine.m4a',
        empty: '',
        number: 3,
      },
    });

    expect(readEnvelope(text)?.voices).toEqual([{ entryId: 'kept', path: 'audio/kept.m4a' }]);
  });

  it('carries a sealed letter and where its voice sits, apart from the journal', () => {
    const letter: FutureLetter = {
      id: 'letter-1',
      writtenAt: new Date('2026-12-15T19:30:00.000Z'),
      opensOn: new Date(2027, 11, 15),
      source: 'voice',
      text: 'Hello from December.',
      durationMs: 48_000,
      hasRecording: true,
      openedAt: null,
      replyIds: [],
      wishes: [],
      wishesRead: false,
    };
    const text = writeEnvelope(JOURNAL, new Map(), {
      letters: [toStoredLetter(letter)],
      voices: new Map([['letter-1', '.letters/letter-1.m4a']]),
    });
    const read = readEnvelope(text);

    expect(read?.letters).toEqual([letter]);
    expect(read?.letterVoices).toEqual([{ entryId: 'letter-1', path: '.letters/letter-1.m4a' }]);
    expect(read?.voices).toEqual([]);
  });

  it('leaves the letters out of a backup that has none, as one made before them', () => {
    const text = writeEnvelope(JOURNAL, new Map(), { letters: [], voices: new Map() });

    expect(JSON.parse(text)).not.toHaveProperty('letters');
  });

  it("carries the person's own moods, and has none in a backup made without them", () => {
    const moods: MoodColours = {
      worn: 'own',
      own: ['plum', 'denim', 'lavender', 'sky', 'yellow'],
      names: ['', '', '', 'Great', ''],
    };

    expect(readEnvelope(writeEnvelope(JOURNAL, new Map(), undefined, moods))?.moodColours).toEqual(moods);
    expect(JSON.parse(writeEnvelope(JOURNAL, new Map()))).not.toHaveProperty('moodColours');
  });

  it('reads the journal of a backup whose moods it cannot read', () => {
    const text = JSON.stringify({ ...JSON.parse(writeEnvelope(JOURNAL, new Map())), moodColours: { own: ['lime'] } });

    expect(readEnvelope(text)).toMatchObject({ json: JOURNAL, moodColours: null });
  });

  it('drops a letter it cannot read and keeps the rest', () => {
    const text = JSON.stringify({
      kind: 'vidlun-backup',
      version: 1,
      journal: {},
      voices: {},
      letters: [
        { id: '../x', writtenAt: '2026-12-15T19:30:00.000Z', opensOn: '2027-12-15', source: 'text', text: 'a', durationMs: null, hasRecording: false, openedAt: null },
        { id: 'fine', writtenAt: '2026-12-15T19:30:00.000Z', opensOn: '2027-12-15', source: 'text', text: 'b', durationMs: null, hasRecording: false, openedAt: null },
        'not a letter',
      ],
    });

    expect(readEnvelope(text)?.letters.map((letter) => letter.id)).toEqual(['fine']);
  });
});
