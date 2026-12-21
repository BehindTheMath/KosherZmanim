/* eslint-disable max-classes-per-file */
// Each class sets `name` explicitly: `this.constructor.name` is minified in the IIFE build.
class BaseCustomError extends Error {}

export class NullPointerException extends BaseCustomError {
  override name = 'NullPointerException';

  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor() {
    super();
  }
}

export class IllegalArgumentException extends BaseCustomError {
  override name = 'IllegalArgumentException';
}

export class IllegalStateException extends BaseCustomError {
  override name = 'IllegalStateException';
}

export class UnsupportedError extends BaseCustomError {
  override name = 'UnsupportedError';
}
