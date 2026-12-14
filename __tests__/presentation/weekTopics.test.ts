import { monthsSection, topicsSection } from '@/presentation/screens/weekTopics';

const WORK = { tag: 'work', entryCount: 3 };

describe('the topics section of the week', () => {
  it('shows the topics to someone with a subscription', () => {
    expect(topicsSection({ hasNarrativeAccess: true, themes: [WORK] })).toBe('open');
  });

  it('shows the lock over topics the week has, to someone without one', () => {
    expect(topicsSection({ hasNarrativeAccess: false, themes: [WORK] })).toBe('locked');
  });

  /*
   * The lock promised topics the week did not have: whoever paid to open it
   * found the section gone (2026-10-30). No topics, no section, for anyone.
   */
  it('shows nothing when the week has no topics, locked or not', () => {
    expect(topicsSection({ hasNarrativeAccess: false, themes: [] })).toBeNull();
    expect(topicsSection({ hasNarrativeAccess: true, themes: [] })).toBeNull();
  });
});

describe('the months block under the week', () => {
  const NOVEMBER = { monthStart: new Date(2026, 10, 1), entryCount: 7, moodCounts: [0, 0, 2, 5, 0] };

  it('shows the months to someone with a subscription', () => {
    expect(monthsSection({ hasNarrativeAccess: true, months: [NOVEMBER] })).toBe('open');
  });

  it('shows the lock over the months there are, to someone without one', () => {
    expect(monthsSection({ hasNarrativeAccess: false, months: [NOVEMBER] })).toBe('locked');
  });

  it('says the months are to come, to anyone, before a month has ended', () => {
    expect(monthsSection({ hasNarrativeAccess: false, months: [] })).toBe('empty');
    expect(monthsSection({ hasNarrativeAccess: true, months: [] })).toBe('empty');
  });
});
