import { useEffect } from 'react';
import { AppState } from 'react-native';

/** How long after a try without internet the next one is made. */
const EVERY_MS = 20_000;

/**
 * What waits for the internet, tried again by itself: every so often while
 * its page is on screen, and as the app is come back to. Asking the system
 * whether there is a network would take a dependency for this alone, and it
 * can say yes where nothing answers.
 */
export function useTryAgain(waiting: boolean, again: () => void): void {
  useEffect(() => {
    if (!waiting) {
      return;
    }

    const tryNow = (): void => {
      if (AppState.currentState === 'active') {
        again();
      }
    };
    const timer = setInterval(tryNow, EVERY_MS);
    const watch = AppState.addEventListener('change', tryNow);

    return () => {
      clearInterval(timer);
      watch.remove();
    };
  }, [again, waiting]);
}
