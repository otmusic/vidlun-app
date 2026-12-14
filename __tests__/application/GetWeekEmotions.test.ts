import { GetWeekEmotions } from '@/application/use-cases/GetWeekEmotions';
import { MoodEntry, type MoodEntryProps } from '@/domain/entities/MoodEntry';
import { InMemoryMoodEntryRepository } from '@/infrastructure/persistence/InMemoryMoodEntryRepository';
import { Confidence } from '@/domain/value-objects/Confidence';
import { MoodScore } from '@/domain/value-objects/MoodScore';

const WEEK_START = new Date(2026, 11, 7);
const WEEK_END = new Date(2026, 11, 14);

let nextId = 0;

function entry(day: number, emotionIds: readonly string[], hour = 20): MoodEntry {
  nextId += 1;

  return MoodEntry.create({
    id: `entry-${nextId}`,
    createdAt: new Date(2026, 11, day, hour, 0),
    source: 'voice',
    rawTranscript: 'anything',
    cleanTranscript: 'Anything.',
    mood: MoodScore.of(3),
    emotionIds,
    confidence: Confidence.of(0.9),
  } satisfies MoodEntryProps);
}

async function emotionsOf(entries: readonly MoodEntry[]) {
  const repository = new InMemoryMoodEntryRepository();

  for (const each of entries) {
    await repository.save(each);
  }

  return new GetWeekEmotions(repository).execute({ weekStart: WEEK_START, weekEnd: WEEK_END });
}

describe('the emotions of the week', () => {
  it('counts the entries an emotion was on, the most frequent first', async () => {
    const emotions = await emotionsOf([
      entry(7, ['bad.tired', 'happy.content']),
      entry(8, ['bad.tired']),
      entry(9, ['bad.tired', 'fearful.anxious']),
    ]);

    expect(emotions[0]).toEqual({ id: 'bad.tired', count: 3 });
    expect(emotions).toHaveLength(3);
  });

  it('leaves out the entries either side of the week', async () => {
    const emotions = await emotionsOf([
      entry(6, ['sad']),
      entry(10, ['happy']),
      entry(14, ['angry']),
    ]);

    expect(emotions).toEqual([{ id: 'happy', count: 1 }]);
  });

  it('puts the one named most recently first when two are as frequent', async () => {
    const emotions = await emotionsOf([entry(8, ['sad']), entry(11, ['happy'])]);

    expect(emotions.map((each) => each.id)).toEqual(['happy', 'sad']);
  });

  it('shows five at most, so the block stays a summary of the week', async () => {
    const emotions = await emotionsOf([
      entry(8, ['happy', 'sad', 'angry']),
      entry(9, ['fearful', 'surprised', 'disgusted']),
    ]);

    expect(emotions).toHaveLength(5);
  });

  it('has nothing to show for a week whose entries named no emotion', async () => {
    expect(await emotionsOf([entry(8, [])])).toEqual([]);
  });
});
