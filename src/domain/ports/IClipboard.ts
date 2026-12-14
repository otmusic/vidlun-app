/** Puts plain text where the person can paste it anywhere. */
export interface IClipboard {
  copyText(text: string): Promise<void>;
}
