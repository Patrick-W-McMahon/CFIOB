/**
 * LocalStore.js
 * A namespaced localStorage wrapper with SSR safety and error handling.
 */

import { isBrowser } from './environment.js';
import { DEFAULT_NAMESPACE, LIBRARY_NAME } from './constants.js';

/**
 * LocalStore
 * Wraps localStorage with a namespace prefix to avoid key collisions.
 * All methods are SSR-safe and will fail gracefully in non-browser environments,
 * or where localStorage is blocked (for example some private browsing modes).
 */
class LocalStore {
  /**
   * @param {string} [namespace='cfiob'] - Prefix applied to all storage keys (e.g. 'myApp:clock')
   */
  constructor(namespace = DEFAULT_NAMESPACE) {
    if (typeof namespace !== 'string' || namespace.length === 0) {
      throw new Error(`${LIBRARY_NAME}: storage namespace must be a non-empty string`);
    }
    this.namespace = namespace;
  }

  /**
   * Builds the full namespaced key.
   * @param {string} key
   * @returns {string}
   */
  #buildKey(key) {
    return `${this.namespace}:${key}`;
  }

  /**
   * Reads and parses a value from localStorage.
   * @param {string} key
   * @param {any} fallback - Returned if key doesn't exist or data is corrupted
   * @returns {any}
   */
  get(key, fallback = null) {
    if (!isBrowser()) return fallback;

    try {
      const raw = window.localStorage.getItem(this.#buildKey(key));
      if (raw === null) return fallback;
      return JSON.parse(raw) ?? fallback;
    } catch (err) {
      console.error(`${LIBRARY_NAME}: LocalStore failed to read key "${key}"`, err);
      return fallback;
    }
  }

  /**
   * Serializes and writes a value to localStorage.
   * @param {string} key
   * @param {any} value - Must be JSON serializable
   * @returns {boolean} true on success, false if unavailable or write fails (e.g. quota exceeded)
   */
  set(key, value) {
    if (!isBrowser()) return false;

    try {
      const serialized = JSON.stringify(value);
      if (serialized === undefined) {
        throw new TypeError('value is not JSON serializable');
      }
      window.localStorage.setItem(this.#buildKey(key), serialized);
      return true;
    } catch (err) {
      console.error(`${LIBRARY_NAME}: LocalStore failed to write key "${key}"`, err);
      return false;
    }
  }

  /**
   * Removes a value from localStorage.
   * @param {string} key
   * @returns {boolean} true on success, false if unavailable
   */
  remove(key) {
    if (!isBrowser()) return false;

    try {
      window.localStorage.removeItem(this.#buildKey(key));
      return true;
    } catch (err) {
      console.error(`${LIBRARY_NAME}: LocalStore failed to remove key "${key}"`, err);
      return false;
    }
  }

  /**
   * Returns all keys in localStorage that belong to this namespace.
   * @returns {string[]} List of keys (without the namespace prefix)
   */
  keys() {
    if (!isBrowser()) return [];

    try {
      const storage = window.localStorage;
      const prefix = `${this.namespace}:`;
      const result = [];
      // Use the standard Storage API instead of Object.keys(localStorage),
      // which is not guaranteed to list stored items in every environment.
      for (let i = 0; i < storage.length; i++) {
        const storageKey = storage.key(i);
        if (storageKey !== null && storageKey.startsWith(prefix)) {
          result.push(storageKey.slice(prefix.length));
        }
      }
      return result;
    } catch (err) {
      console.error(`${LIBRARY_NAME}: LocalStore failed to list keys`, err);
      return [];
    }
  }

  /**
   * Removes all keys in localStorage that belong to this namespace.
   * @returns {boolean} true if every key was removed, false otherwise
   */
  clear() {
    if (!isBrowser()) return false;

    try {
      // keys() is collected up front, so removing while looping is safe.
      return this.keys()
        .map(key => this.remove(key))
        .every(Boolean);
    } catch (err) {
      console.error(`${LIBRARY_NAME}: LocalStore failed to clear namespace`, err);
      return false;
    }
  }
}

export default LocalStore;
