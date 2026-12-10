import { FindRecordedEntries } from '@/application/use-cases/FindRecordedEntries';
import type { IRecordingLengths } from '@/domain/ports/IRecordingLengths';
import type { IVoiceMontage } from '@/domain/ports/IVoiceMontage';
import { InMemoryRecordingStore } from './fakes';

/** The voice module's measuring, by uri; one it cannot read is left out. */
class Measuring implements Pick<IVoiceMontage, 'lengths'> {
  readonly asked: (readonly string[])[] = [];
  readonly known = new Map<string, number>();
  absent = false;
  broken = false;

  lengths(uris: readonly string[]): Promise<readonly (number | null)[] | null> {
    this.asked.push(uris);

    if (this.broken) {
      return Promise.reject(new Error('module gone'));
    }

    return Promise.resolve(this.absent ? null : uris.map((uri) => this.known.get(uri) ?? null));
  }
}

class RememberedLengths implements IRecordingLengths {
  kept = new Map<string, number>();
  writes = 0;

  all(): Promise<ReadonlyMap<string, number>> {
    return Promise.resolve(new Map(this.kept));
  }

  replace(lengths: ReadonlyMap<string, number>): Promise<void> {
    this.kept = new Map(lengths);
    this.writes += 1;

    return Promise.resolve();
  }

  clear(): Promise<void> {
    this.kept = new Map();

    return Promise.resolve();
  }
}

function setUp() {
  const recordings = new InMemoryRecordingStore();
  const measuring = new Measuring();
  const lengths = new RememberedLengths();

  return { recordings, measuring, lengths, find: new FindRecordedEntries(recordings, measuring, lengths) };
}

describe('which entries still have their audio', () => {
  it('names the entries whose recording is kept, and no others', async () => {
    const { recordings, find } = setUp();

    await recordings.keep('spoken', 'file:///take.wav');
    await recordings.keep('deleted', 'file:///other.wav');
    await recordings.discard('deleted');

    expect([...(await find.execute()).keys()]).toEqual(['spoken']);
  });

  it('says how long each recording runs, measuring it only the first time', async () => {
    const { recordings, measuring, lengths, find } = setUp();

    await recordings.keep('morning', 'file:///morning.m4a');
    measuring.known.set('file:///morning.m4a', 102_400);

    expect((await find.execute()).get('morning')).toBe(102_400);

    await recordings.keep('evening', 'file:///evening.m4a');
    measuring.known.set('file:///evening.m4a', 48_000);
    const second = await find.execute();

    expect(second.get('morning')).toBe(102_400);
    expect(second.get('evening')).toBe(48_000);
    expect(measuring.asked).toEqual([['file:///morning.m4a'], ['file:///evening.m4a']]);

    const writes = lengths.writes;

    await find.execute();

    expect(measuring.asked).toHaveLength(2);
    expect(lengths.writes).toBe(writes);
  });

  it('forgets the length of a voice that is gone', async () => {
    const { recordings, measuring, lengths, find } = setUp();

    await recordings.keep('kept', 'file:///kept.m4a');
    await recordings.keep('gone', 'file:///gone.m4a');
    measuring.known.set('file:///kept.m4a', 60_000);
    measuring.known.set('file:///gone.m4a', 30_000);
    await find.execute();
    await recordings.discard('gone');
    await find.execute();

    expect([...lengths.kept.keys()]).toEqual(['kept']);
  });

  it('keeps the microphone without a length where nothing could measure it, and tries again later', async () => {
    const { recordings, measuring, lengths, find } = setUp();

    await recordings.keep('compacting', 'file:///compacting.wav');

    expect((await find.execute()).get('compacting')).toBeNull();
    expect(lengths.kept.size).toBe(0);

    measuring.known.set('file:///compacting.wav', 5_000);

    expect((await find.execute()).get('compacting')).toBe(5_000);
  });

  it('still names the entries when the voice module is missing or fails', async () => {
    const { recordings, measuring, find } = setUp();

    await recordings.keep('spoken', 'file:///take.wav');
    measuring.absent = true;

    expect([...(await find.execute())]).toEqual([['spoken', null]]);

    measuring.absent = false;
    measuring.broken = true;

    expect([...(await find.execute())]).toEqual([['spoken', null]]);
  });
});
