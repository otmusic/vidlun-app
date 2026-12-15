import { futureLetterState, letterNoticeAt, type FutureLetter } from '../../domain/entities/FutureLetter';
import type { IClock } from '../../domain/ports/IClock';
import type { IFutureLetters } from '../../domain/ports/IFutureLetters';
import type { ILetterNotice } from '../../domain/ports/ILetterNotice';

/**
 * Sets the sealed letter's notification again, for a letter that came back
 * from a backup: the phone it was sealed on scheduled it, this one has not.
 * Nothing is set for a morning already past, and nothing when no letter is
 * sealed.
 */
export class RenewLetterNotice {
  constructor(
    private readonly letters: IFutureLetters,
    private readonly notice: ILetterNotice,
    private readonly clock: IClock,
  ) {}

  async execute(textFor: (letter: FutureLetter) => { readonly title: string; readonly body: string }): Promise<boolean> {
    const now = this.clock.now();
    const sealed = (await this.letters.findAll())
      .filter((letter) => futureLetterState(letter, now) === 'sealed')
      .sort((a, b) => a.opensOn.getTime() - b.opensOn.getTime())[0];

    if (sealed === undefined || letterNoticeAt(sealed.opensOn) <= now) {
      return false;
    }

    return this.notice.schedule(letterNoticeAt(sealed.opensOn), textFor(sealed));
  }
}
