import type { FoundWish, IWishFinder } from '../../domain/ports/IWishFinder';

/** About what Haiku takes, so "Reading the letter" is seen. */
const DEFAULT_DELAY_MS = 1500;
const WISHES = 4;
const WORDS_IN_A_WISH = 4;

/**
 * Wishes without the network, for walking an opened letter in the simulator
 * alongside `FakeReflectionAnalyzer`: the letter's last sentences, each cut
 * to its first words. It reads nothing.
 *
 * **Development only, and behind the same flag**: a release build must never
 * ask someone about a wish nobody looked for.
 */
export class FakeWishFinder implements IWishFinder {
  constructor(private readonly delayMs: number = DEFAULT_DELAY_MS) {}

  find(letter: string): Promise<readonly FoundWish[]> {
    const sentences = (letter.match(/[^.!?]+[.!?]*/g) ?? []).map((each) => each.trim()).filter((each) => each !== '');

    return new Promise((resolve) => {
      setTimeout(() => {
        resolve(
          sentences.slice(-WISHES).map((quote) => ({
            text: quote.split(/\s+/).slice(0, WORDS_IN_A_WISH).join(' ').replace(/[.,!?]+$/, ''),
            quote,
          })),
        );
      }, this.delayMs);
    });
  }
}
