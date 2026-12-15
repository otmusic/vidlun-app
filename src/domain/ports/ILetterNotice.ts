/**
 * The one notification a sealed letter has: the morning of its day, at ten
 * (owner's word, 2026-12-15). One letter is sealed at a time, so there is
 * never more than one standing.
 */
export interface ILetterNotice {
  /** Replaces whatever stood. False when the phone will not deliver it; the letter is sealed either way. */
  schedule(at: Date, text: { readonly title: string; readonly body: string }): Promise<boolean>;
  cancel(): Promise<void>;
}
