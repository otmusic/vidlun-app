import { setStringAsync } from 'expo-clipboard';

import type { IClipboard } from '../../domain/ports/IClipboard';

export class ExpoClipboard implements IClipboard {
  async copyText(text: string): Promise<void> {
    await setStringAsync(text);
  }
}
