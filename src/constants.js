/**
 * constants.js
 * Shared default values and error codes.
 */

/** Prefix used in every error and log message. */
export const LIBRARY_NAME = 'CFIOB';

/** Default separator between header fields. */
export const DEFAULT_DELIMITER = '|';

/** Default prefix for localStorage keys. */
export const DEFAULT_NAMESPACE = 'cfiob';

/** Default file types shown in the import file picker. */
export const DEFAULT_ACCEPT = '.dat,.txt';

/** File name used by exportFile when none is given. */
export const DEFAULT_FILENAME = 'cfiob.dat';

/**
 * Error codes passed to importFile's onError callback.
 * @readonly
 * @enum {string}
 */
export const ERROR_CODES = Object.freeze({
  INVALID_FORMAT: 'INVALID_FORMAT',
  INVALID_HEADER: 'INVALID_HEADER',
  INVALID_DATA: 'INVALID_DATA',
  READ_ERROR: 'READ_ERROR',
  SSR_ERROR: 'SSR_ERROR'
});
