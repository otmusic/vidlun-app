import type { ILetterNotice } from '../../domain/ports/ILetterNotice';
import type { NotificationCenter, NotificationText } from './NotificationCenter';

/**
 * The sealed letter's morning, replaced as a whole on every schedule, the
 * requests taking turns as the affirmation's do.
 */
export class ExpoLetterNotice implements ILetterNotice {
  private turn: Promise<unknown> = Promise.resolve();

  constructor(private readonly center: NotificationCenter) {}

  schedule(at: Date, text: NotificationText): Promise<boolean> {
    return this.inTurn(async () => {
      await this.center.cancel('letter');

      if (!(await this.center.granted())) {
        return false;
      }

      await this.center.scheduleLetter(at, text);

      return true;
    });
  }

  cancel(): Promise<void> {
    return this.inTurn(() => this.center.cancel('letter'));
  }

  /** Runs after whatever is already running, whether that ended well or not. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const mine = this.turn.then(work, work);

    this.turn = mine.catch(() => undefined);

    return mine;
  }
}
