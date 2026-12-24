import { nextToAsk, quotedIn, type LetterWish } from '@/domain/entities/LetterWish';

const LETTER =
  "Hi. It is December and it's snowing. This year I want to finally finish the renovation, see Mom more often and go to the mountains. And start drawing!";

function wish(id: string, answer: LetterWish['answer']): LetterWish {
  return { id, text: `Wish ${id}`, quote: null, answer };
}

describe('the words of a letter a wish comes from', () => {
  it('are the letter\'s own slice, its capitals and signs as they stand', () => {
    expect(quotedIn(LETTER, 'this year i want to finally finish the renovation')).toBe(
      'This year I want to finally finish the renovation',
    );
    expect(quotedIn(LETTER, 'see mom more often')).toBe('see Mom more often');
  });

  it('keep what closes the sentence, and nothing past it', () => {
    expect(quotedIn(LETTER, 'And start drawing')).toBe('And start drawing!');
    expect(quotedIn(LETTER, 'go to the mountains')).toBe('go to the mountains.');
    expect(quotedIn(LETTER, 'finish the renovation')).toBe('finish the renovation');
  });

  it('are found past a word the model mended, which stays as the letter has it', () => {
    expect(quotedIn(LETTER, 'I want to finally finish the renovations')).toBe(
      'I want to finally finish the renovation',
    );
    expect(quotedIn(LETTER, 'I want to at last finish the renovation')).toBeNull();
    expect(quotedIn(LETTER, 'I want to really finish the renovation')).toBe('I want to finally finish the renovation');
    expect(quotedIn(LETTER, 'also see Mom more often')).toBe('see Mom more often');
  });

  it('are nothing when the letter does not say them', () => {
    expect(quotedIn(LETTER, 'learn to play the piano')).toBeNull();
    // "the" is in the letter; one word in common is not a quote.
    expect(quotedIn(LETTER, 'the piano')).toBeNull();
    // Nor is the way every wish begins.
    expect(quotedIn(LETTER, 'I want to learn the piano')).toBeNull();
    expect(quotedIn(LETTER, 'this year I want to buy a house')).toBeNull();
    expect(quotedIn(LETTER, '')).toBeNull();
    expect(quotedIn(LETTER, '\u2026')).toBeNull();
    expect(quotedIn('', 'finish')).toBeNull();
  });

  it('may be a single word, when the quote is that word', () => {
    expect(quotedIn('Moved?', 'moved')).toBe('Moved?');
  });

  it('match in Ukrainian, whichever apostrophe either side writes', () => {
    // "I want a big family", with the letter's apostrophe curly and the quote's straight.
    const said = '\u0425\u043E\u0447\u0443 \u0432\u0435\u043B\u0438\u043A\u0443 \u0441\u0456\u043C\u2019\u044E.';

    expect(quotedIn(said, said.toLowerCase().replace('\u2019', "'"))).toBe(said);
  });
});

describe('the wishes of a letter', () => {
  const wishes = [wish('a', 'cameTrue'), wish('b', 'skipped'), wish('c', null), wish('d', 'letGo'), wish('e', null)];

  it('are asked about from the first one left, until none is', () => {
    expect(nextToAsk(wishes)?.id).toBe('c');
    expect(nextToAsk([wish('a', 'partly'), wish('b', 'skipped')])).toBeNull();
    expect(nextToAsk([])).toBeNull();
  });
});
