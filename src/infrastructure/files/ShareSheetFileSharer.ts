import { Share } from 'react-native';
import { File, Paths } from 'expo-file-system';

import type { IFileSharer } from '../../domain/ports/IFileSharer';
import { removeFromCache } from './cache';

/**
 * Writes into the cache, the right place for a file that only exists to be
 * handed over, and removes it once the sheet is done with it.
 *
 * iOS reports back only after the chosen app has finished with the file, or
 * the sheet was closed, so nothing is taken from under a share in progress.
 * Android's sheet reports back as it opens; a sharer there will need its own
 * moment to clean up.
 */
export class ShareSheetFileSharer implements IFileSharer {
  async share(filename: string, contents: string): Promise<boolean> {
    return this.shareFile(writeToCache(filename, contents, 'utf8'));
  }

  async sharePng(filename: string, base64Png: string): Promise<boolean> {
    return this.shareFile(writeToCache(filename, base64Png, 'base64'));
  }

  async shareFile(uri: string): Promise<boolean> {
    try {
      const outcome = await Share.share({ url: uri });

      return outcome.action === Share.sharedAction;
    } finally {
      removeFromCache(uri);
    }
  }
}

/** A fresh file in the cache under `filename`, holding `contents`; its URI. */
export function writeToCache(filename: string, contents: string, encoding: 'utf8' | 'base64'): string {
  const file = new File(Paths.cache, filename);

  if (file.exists) {
    file.delete();
  }

  file.write(contents, { encoding });

  return file.uri;
}
