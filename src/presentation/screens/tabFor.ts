import type { Tab } from '../components/TabBar';
import type { CaptureStage } from '../hooks/useCaptureFlow';

/**
 * Which tab the bar shows lit, or null where there is no bar. The bar is on
 * every screen that is read or browsed (owner's word, 2026-12-14): home and
 * what opens from it light home, an entry opened from the journal lights the
 * journal. It stays off the subscription and the documents opened from it
 * (the owner's one exception), and off what is a flow of its own: speaking,
 * the card and its saving, the grounding exercise and the affirmation, where
 * a tab would be a way out in the middle of something.
 */
export function tabFor(stage: CaptureStage): Tab | null {
  switch (stage.kind) {
    case 'idle':
    case 'stats':
    case 'months':
    case 'month':
    case 'topics':
    case 'topic':
    case 'vocabulary':
      return 'home';
    case 'history':
      return 'journal';
    case 'settings':
      return 'me';
    case 'detail':
      return stage.backTo === null && stage.from === 'history' ? 'journal' : 'home';
    // An opened letter is read like an entry: lit where it was opened from.
    case 'letter':
      return stage.from === 'settings' ? 'me' : 'home';
    default:
      return null;
  }
}
