import { planLook } from '@/presentation/components/planLook';

describe('the plan button on Home', () => {
  it('is an outline when there is no plan, read aloud as the free plan', () => {
    expect(planLook('none')).toEqual({ filled: false, checked: false, label: 'home.planFree' });
  });

  it('fills for a trial but keeps the check for the subscription itself', () => {
    expect(planLook('trial')).toEqual({ filled: true, checked: false, label: 'subs.trialActive' });
  });

  it('fills and carries the check for a paid subscription', () => {
    expect(planLook('subscribed')).toEqual({ filled: true, checked: true, label: 'subs.manageTitle' });
  });
});
