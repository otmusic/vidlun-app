/** What a tap on one of the app's notifications opens. */
export interface NotificationTapHandlers {
  /** The affirmation's morning: the cards. */
  readonly affirmation: () => void;
  /** A letter's morning: the letter (2026-12-15). */
  readonly letter: () => void;
}

/**
 * Taps on the app's notifications that should open something in it. The
 * affirmation and the letter do; the evening reminder opens the app where it
 * was.
 */
export interface INotificationTaps {
  /**
   * Calls back on every such tap, including the one that launched the app.
   * Returns the way to stop listening.
   */
  listen(handlers: NotificationTapHandlers): () => void;
}
