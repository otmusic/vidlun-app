/** How saving a picture to the person's photos went. */
export type PhotoSaveOutcome = 'saved' | 'denied';

/**
 * Adds a picture the app made to the person's photo library, asking first
 * the one time the system wants it asked. Only adds: nothing in the library
 * is ever read.
 */
export interface IPhotoLibrary {
  /** `base64Png` is the picture itself; `filename` names it on its way in. */
  savePng(filename: string, base64Png: string): Promise<PhotoSaveOutcome>;
}
