import { requestPermissionsAsync, saveToLibraryAsync } from 'expo-media-library/legacy';

import type { IPhotoLibrary, PhotoSaveOutcome } from '../../domain/ports/IPhotoLibrary';
import { removeFromCache } from './cache';
import { writeToCache } from './ShareSheetFileSharer';

/**
 * Asks for add-only access, which is all a save needs: the library is never
 * read, so the app never asks to see it. The picture passes through the cache
 * on its way in and is removed once the library has its own copy.
 */
export class MediaLibraryPhotos implements IPhotoLibrary {
  async savePng(filename: string, base64Png: string): Promise<PhotoSaveOutcome> {
    const access = await requestPermissionsAsync(true);

    if (!access.granted) {
      return 'denied';
    }

    const uri = writeToCache(filename, base64Png, 'base64');

    try {
      await saveToLibraryAsync(uri);

      return 'saved';
    } finally {
      removeFromCache(uri);
    }
  }
}
