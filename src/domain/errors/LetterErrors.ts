import { DomainError } from './DomainError';

/** One letter at a time (owner's word, 2026-12-15): a new one waits until the last is opened. */
export class LetterAlreadyWaitingError extends DomainError {
  constructor() {
    super('A letter is already waiting to be opened.');
  }
}

export class LetterDayOutOfRangeError extends DomainError {
  constructor(day: Date) {
    super(`A letter cannot open on ${day.toDateString()}: the day must be from tomorrow to ten years on.`);
  }
}

/** A sealed letter is not opened before its day, whatever asks for it. */
export class LetterStillSealedError extends DomainError {
  constructor(id: string) {
    super(`Letter "${id}" is still sealed.`);
  }
}

export class LetterNotFoundError extends DomainError {
  constructor(id: string) {
    super(`No letter "${id}".`);
  }
}

export class LetterWishNotFoundError extends DomainError {
  constructor(id: string) {
    super(`No wish "${id}" in this letter.`);
  }
}

export class EmptyLetterWishError extends DomainError {
  constructor() {
    super('A wish needs words.');
  }
}
