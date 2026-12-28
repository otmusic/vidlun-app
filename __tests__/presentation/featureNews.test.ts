import type { LetterShelf } from '@/application/use-cases/GetFutureLetters';
import { NEW_FEATURES } from '@/domain/entities/NewFeature';
import type { Tab } from '@/presentation/components/TabBar';
import { featuresInUse, newsOn } from '@/presentation/screens/featureNews';

const TABS: readonly Tab[] = ['home', 'journal', 'stats', 'me'];

function shelf(count: number): LetterShelf {
  return { sealed: null, due: null, opened: null, count, since: null };
}

describe('where the new things are', () => {
  it('finds the letter to oneself on the "Me" tab', () => {
    expect(newsOn('me', ['futureLetter'])).toEqual(['futureLetter']);
    expect(newsOn('home', ['futureLetter'])).toEqual([]);
  });

  it('finds the mood colours there too', () => {
    expect(newsOn('me', ['moodColours'])).toEqual(['moodColours']);
  });

  it('has a tab for every new thing, so none is announced nowhere', () => {
    expect(TABS.flatMap((tab) => newsOn(tab, NEW_FEATURES))).toHaveLength(NEW_FEATURES.length);
  });

  it('leaves a tab bare once nothing on it is new', () => {
    expect(newsOn('me', [])).toEqual([]);
  });
});

describe('what is in use already', () => {
  it('takes a written letter for knowing about letters', () => {
    expect(featuresInUse(shelf(1))).toEqual(['futureLetter']);
  });

  it('takes an empty shelf for not knowing yet', () => {
    expect(featuresInUse(shelf(0))).toEqual([]);
  });
});
