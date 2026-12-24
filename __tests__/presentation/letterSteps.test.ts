import { letterSteps, stepAfter, stepBefore } from '@/presentation/hooks/letterSteps';

describe('the pages of an opened letter', () => {
  it('are the letter, the reply and the next letter', () => {
    expect(letterSteps(true)).toEqual(['letter', 'reply', 'next']);
  });

  it('leave the next letter out while another one waits', () => {
    expect(letterSteps(false)).toEqual(['letter', 'reply']);
  });

  it('are gone through one at a time, both ways', () => {
    expect(stepAfter('letter')).toBe('reply');
    expect(stepAfter('reply')).toBe('next');
    expect(stepAfter('next')).toBeNull();
    expect(stepBefore('next')).toBe('reply');
    expect(stepBefore('reply')).toBe('letter');
    expect(stepBefore('letter')).toBeNull();
  });
});
