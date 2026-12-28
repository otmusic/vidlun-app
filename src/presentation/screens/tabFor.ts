import type { Tab } from '../components/TabBar';
import type { CaptureStage } from '../hooks/useCaptureFlow';

/**
 * Which tab the bar shows lit, or null where there is no bar. The bar is on
 * every screen that is read or browsed (owner's word, 2026-12-14): home and
 * what opens from it light home, an entry opened from the journal lights the
 * journal, and the statistics and every page opened from them light their
 * own tab (owner's word, 2026-12-16); an entry opened from any of those
 * lights the tab of the page it goes back to. It stays off the subscription
 * and the documents opened from it
 * (the owner's one exception), and off what is a flow of its own: speaking,
 * the card and its saving, the grounding exercise and the affirmation, where
 * a tab would be a way out in the middle of something.
 */
export function tabFor(stage: CaptureStage): Tab | null {
  switch (stage.kind) {
    case 'idle':
      return 'home';
    case 'stats':
    case 'months':
    case 'topics':
    case 'vocabulary':
      return 'stats';
    // Home's card opens the month just ended; the months list, every other.
    case 'month':
      return stage.from === 'idle' ? 'home' : 'stats';
    case 'topic':
      return tabFor(stage.from);
    case 'history':
      return 'journal';
    case 'settings':
    case 'letters':
    case 'moodColours':
      return 'me';
    case 'detail':
      if (stage.backTo !== null) {
        return tabFor(stage.backTo);
      }

      return stage.from === 'history' ? 'journal' : 'home';
    // An opened letter is read like an entry: lit where it was opened from.
    case 'letter':
      return stage.from === 'idle' ? 'home' : 'me';
    default:
      return null;
  }
}
