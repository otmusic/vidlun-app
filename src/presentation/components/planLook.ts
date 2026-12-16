import type { Entitlement } from '@/domain/entities/Entitlement';
import type { TranslationKey } from '@/i18n';

/**
 * How the plan button on Home looks for each plan (owner's pick, 2026-12-16,
 * canvas boards HomePlanA*): an outline without one, a filled sand circle
 * with one, and a small check for the subscription itself, so the trial and
 * the paid month do not look alike.
 */
export interface PlanLook {
  /** Sand fill and an ink crown; without it, an outline and a soft crown. */
  readonly filled: boolean;
  /** The accent check at the corner. */
  readonly checked: boolean;
  /** What VoiceOver reads: the plan, since the circle shows it only as a shape. */
  readonly label: TranslationKey;
}

export function planLook(plan: Entitlement): PlanLook {
  switch (plan) {
    case 'none':
      return { filled: false, checked: false, label: 'home.planFree' };
    case 'trial':
      return { filled: true, checked: false, label: 'subs.trialActive' };
    case 'subscribed':
      return { filled: true, checked: true, label: 'subs.manageTitle' };
  }
}
