import { monthsSection, quietLineKey, topicsSection } from '@/presentation/screens/weekTopics';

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
   * found the section gone (2026-10-30). No topics, no lock, for anyone; since
   * 2026-12-14 the block stays, quiet, rather than going.
   */
  it('keeps a quiet block, never the lock, when the week has no topics', () => {
    expect(topicsSection({ hasNarrativeAccess: false, themes: [] })).toBe('quiet');
    expect(topicsSection({ hasNarrativeAccess: true, themes: [] })).toBe('quiet');
  });
});

describe('the line a quiet block of the week says', () => {
  it('says what the mood chart says in a week without entries', () => {
    expect(quietLineKey('topics', { entryCount: 0, weeksBack: 0 })).toBe('stats.quietWeek');
    expect(quietLineKey('emotions', { entryCount: 0, weeksBack: 0 })).toBe('stats.quietWeek');
    expect(quietLineKey('emotions', { entryCount: 0, weeksBack: 3 })).toBe('stats.quietPast');
  });

  it('says what the block lacks when the week has entries', () => {
    expect(quietLineKey('topics', { entryCount: 2, weeksBack: 0 })).toBe('stats.topicsNoneYet');
    expect(quietLineKey('topics', { entryCount: 2, weeksBack: 1 })).toBe('stats.topicsNonePast');
    expect(quietLineKey('emotions', { entryCount: 2, weeksBack: 0 })).toBe('stats.emotionsNoneYet');
    expect(quietLineKey('emotions', { entryCount: 2, weeksBack: 1 })).toBe('stats.emotionsNonePast');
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
