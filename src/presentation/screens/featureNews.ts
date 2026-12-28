import type { LetterShelf } from '@/application/use-cases/GetFutureLetters';
import type { NewFeature } from '@/domain/entities/NewFeature';

import type { Tab } from '../components/TabBar';

/** The tab each new thing is found on, which is the one that gets the dot. */
const TAB_OF: Readonly<Record<NewFeature, Tab>> = {
  futureLetter: 'me',
  moodColours: 'me',
};

/** What of the new is on this tab. */
export function newsOn(tab: Tab, news: readonly NewFeature[]): readonly NewFeature[] {
  return news.filter((feature) => TAB_OF[feature] === tab);
}

/** What the person has in their hands already, and so needs no pointing out. */
export function featuresInUse(letters: LetterShelf): readonly NewFeature[] {
  return letters.count > 0 ? ['futureLetter'] : [];
}
