/**
 * environment.js
 * Detects whether browser APIs are available.
 */

/**
 * Returns true when running in a browser page, where `window` and `document` exist.
 * Returns false during server-side rendering, in Node and in web workers.
 * @returns {boolean}
 */
export const isBrowser = () => typeof window !== 'undefined' && typeof document !== 'undefined';
