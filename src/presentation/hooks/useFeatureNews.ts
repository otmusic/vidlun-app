import { useCallback, useEffect, useRef, useState } from 'react';

import type { LetterShelf } from '@/application/use-cases/GetFutureLetters';
import { unseenFeatures, type NewFeature } from '@/domain/entities/NewFeature';
import type { Settings } from '@/domain/ports/ISettings';

import { featuresInUse } from '../screens/featureNews';

export interface FeatureNews {
  /** The new things not pointed out yet. */
  readonly news: readonly NewFeature[];
  readonly markSeen: (features: readonly NewFeature[]) => void;
}

/**
 * What is new in the app for this person. Nothing until the letters are read:
 * a dot that lights at launch and goes out a moment later is worse than one
 * that comes a moment late.
 */
export function useFeatureNews(
  settings: Settings,
  letters: LetterShelf | null,
  onSettingsChange: (settings: Settings) => void,
): FeatureNews {
  const markSeen = useCallback(
    (features: readonly NewFeature[]) => {
      onSettingsChange({ ...settings, seenFeatures: [...settings.seenFeatures, ...features] });
    },
    [onSettingsChange, settings],
  );
  const news = letters === null ? [] : unseenFeatures(settings.seenFeatures, featuresInUse(letters));

  /*
   * What is in use is written down as seen, not only left out: someone who
   * deletes their only letter would otherwise be told the letters are new.
   */
  useEffect(() => {
    const known =
      letters === null
        ? []
        : featuresInUse(letters).filter((feature) => !settings.seenFeatures.includes(feature));

    if (known.length > 0) {
      markSeen(known);
    }
  }, [letters, markSeen, settings.seenFeatures]);

  return { news, markSeen };
}

/**
 * What is new on this page, held for as long as the page is open. It is
 * written down as seen the moment the page opens, so an app closed from here
 * does not bring the dot back, while the light stays until the person leaves.
 */
export function useNewsHere(
  news: readonly NewFeature[],
  onSeen: (features: readonly NewFeature[]) => void,
): readonly NewFeature[] {
  const [here] = useState(news);
  const told = useRef(false);

  useEffect(() => {
    if (told.current || here.length === 0) {
      return;
    }

    told.current = true;
    onSeen(here);
  }, [here, onSeen]);

  return here;
}
