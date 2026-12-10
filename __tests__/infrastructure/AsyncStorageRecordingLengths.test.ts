import { AsyncStorageRecordingLengths } from '@/infrastructure/persistence/AsyncStorageRecordingLengths';

import { InMemoryKeyValueStore } from './fakes';

describe('the recording lengths kept on the phone', () => {
  it('keeps what it was given in place of what it had', async () => {
    const lengths = new AsyncStorageRecordingLengths(new InMemoryKeyValueStore());

    await lengths.replace(new Map([['e1', 1_000], ['e2', 2_000]]));
    await lengths.replace(new Map([['e2', 2_000], ['e3', 3_000]]));

    expect([...(await lengths.all())]).toEqual([
      ['e2', 2_000],
      ['e3', 3_000],
    ]);
  });

  it('removes its key when nothing is left, and on clearing', async () => {
    const store = new InMemoryKeyValueStore();
    const lengths = new AsyncStorageRecordingLengths(store);

    await lengths.replace(new Map([['e1', 1_000]]));
    await lengths.replace(new Map());

    expect(await store.getItem('vidlun.recordingLengths')).toBeNull();

    await lengths.replace(new Map([['e1', 1_000]]));
    await lengths.clear();

    expect(await store.getItem('vidlun.recordingLengths')).toBeNull();
  });

  it('reads anything that is not a length as not measured', async () => {
    const store = new InMemoryKeyValueStore();

    await store.setItem('vidlun.recordingLengths', JSON.stringify({ e1: 1_000, e2: -5, e3: 'long', e4: null }));

    expect([...(await new AsyncStorageRecordingLengths(store).all())]).toEqual([['e1', 1_000]]);

    await store.setItem('vidlun.recordingLengths', 'not json');

    expect((await new AsyncStorageRecordingLengths(store).all()).size).toBe(0);
  });
});
