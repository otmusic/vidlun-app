/** A wish as it was found in a letter, before it is held against the letter's own words. */
export interface FoundWish {
  readonly text: string;
  readonly quote: string;
}

/**
 * Finds what a person wished for in a letter to their future self. Called
 * once per letter, as it is opened and never before.
 *
 * Throws `AnalyzerUnreachableError` when there is no way to it, so the
 * screen can say that it is the internet that is missing.
 */
export interface IWishFinder {
  /** In the letter's order; empty when the letter wishes for nothing. */
  find(letter: string): Promise<readonly FoundWish[]>;
}
