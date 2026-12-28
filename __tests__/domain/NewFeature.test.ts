import { NEW_FEATURES, unseenFeatures } from '@/domain/entities/NewFeature';

describe('what is still new to a person', () => {
  it('points out everything to someone who has seen none of it', () => {
    expect(unseenFeatures([], [])).toEqual(NEW_FEATURES);
  });

  it('points a thing out once', () => {
    expect(unseenFeatures(['futureLetter'], [])).not.toContain('futureLetter');
  });

  it('points out what came later to someone who has seen the earlier thing', () => {
    expect(unseenFeatures(['futureLetter'], [])).toEqual(['moodColours']);
  });

  it('does not call new what the person uses already', () => {
    expect(unseenFeatures([], ['futureLetter'])).not.toContain('futureLetter');
  });
});
