/**
 * CFIOB.js
 * Core class that bridges browser localStorage and portable data files.
 */

import LocalStore from './LocalStore.js';
import { isBrowser } from './environment.js';
import { buildFileContents, parseFileContents } from './fileFormat.js';
import {
  DEFAULT_ACCEPT,
  DEFAULT_DELIMITER,
  DEFAULT_FILENAME,
  DEFAULT_NAMESPACE,
  ERROR_CODES,
  LIBRARY_NAME
} from './constants.js';

/**
 * Throws if the options passed to the CFIOB constructor are invalid.
 * @param {Object} options
 */
const assertValidOptions = (options) => {
  if (!options || !options.header) {
    throw new Error(`${LIBRARY_NAME}: options.header is required`);
  }
  const { fields, delimiter, validate, migrate } = options.header;

  if (!Array.isArray(fields) || fields.length === 0) {
    throw new Error(`${LIBRARY_NAME}: options.header.fields must be a non-empty array`);
  }
  if (!fields.every(field => typeof field === 'string' && field.length > 0)) {
    throw new Error(`${LIBRARY_NAME}: options.header.fields must contain only non-empty strings`);
  }
  if (new Set(fields).size !== fields.length) {
    throw new Error(`${LIBRARY_NAME}: options.header.fields must not contain duplicates`);
  }
  if (
    delimiter !== undefined &&
    (typeof delimiter !== 'string' || delimiter.length === 0 || /[\r\n]/.test(delimiter))
  ) {
    throw new Error(
      `${LIBRARY_NAME}: options.header.delimiter must be a non-empty string without line breaks`
    );
  }
  if (typeof validate !== 'function') {
    throw new Error(`${LIBRARY_NAME}: options.header.validate must be a function`);
  }
  if (migrate !== undefined && typeof migrate !== 'function') {
    throw new Error(`${LIBRARY_NAME}: options.header.migrate must be a function when provided`);
  }
};

/**
 * CFIOB (Client File IO Bridge)
 *
 * @example
 * const bridge = new CFIOB({
 *   header: {
 *     fields: ['appId', 'system', 'version'],
 *     delimiter: '|',
 *     validate: ({ appId, system }) => appId === 'MYAPP' && system === 'CLOCK'
 *   },
 *   storage: { namespace: 'myApp:clock' }
 * });
 */
class CFIOB {
  #fields;
  #delimiter;
  #validate;
  #migrate;

  /**
   * @param {Object} options
   * @param {Object} options.header - Header configuration
   * @param {string[]} options.header.fields - Ordered list of field names
   * @param {string} [options.header.delimiter='|'] - Character(s) separating header fields
   * @param {Function} options.header.validate - Receives parsed header fields, returns true if valid
   * @param {Function} [options.header.migrate] - Receives (fields, data), returns migrated data
   * @param {Object} [options.storage] - localStorage configuration
   * @param {string} [options.storage.namespace='cfiob'] - Prefix for all localStorage keys
   */
  constructor(options) {
    assertValidOptions(options);

    this.#fields = [...options.header.fields];
    this.#delimiter = options.header.delimiter ?? DEFAULT_DELIMITER;
    this.#validate = options.header.validate;
    this.#migrate = options.header.migrate;

    /** Namespaced localStorage helper for this instance. */
    this.storage = new LocalStore(options.storage?.namespace ?? DEFAULT_NAMESPACE);
  }

  /**
   * Exports data to a downloadable file.
   * Triggers a file download in the browser.
   *
   * @param {Object} options
   * @param {any} options.data - Data to export. Must be JSON serializable
   * @param {string} options.filename - Name of the downloaded file
   * @param {Object} options.headerValues - Values for each field defined in header.fields
   * @returns {boolean} true on success, false in SSR / non-browser environments or on error
   */
  exportFile({ data, filename, headerValues } = {}) {
    if (!isBrowser()) return false;

    let url;
    try {
      const fileContents = buildFileContents({
        fields: this.#fields,
        delimiter: this.#delimiter,
        headerValues,
        data
      });

      const blob = new Blob([fileContents], { type: 'text/plain;charset=utf-8' });
      url = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename || DEFAULT_FILENAME;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      return true;
    } catch (err) {
      console.error(`${LIBRARY_NAME}: exportFile failed`, err);
      return false;
    } finally {
      // Revoking the URL synchronously can cancel the download in some browsers,
      // so release it once the click has been handled. Also runs if a step failed.
      if (url) setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }

  /**
   * Opens the browser file picker and imports a CFIOB file.
   * Validates the header before parsing data.
   * Runs migration if a migrate function was provided.
   *
   * Must be called from a user gesture (e.g. a click handler), because browsers
   * only open the file picker in response to user interaction.
   *
   * @param {Object} options
   * @param {Function} options.onSuccess - Called with (data, headerFields) on success
   * @param {Function} options.onError - Called with an error object on failure
   *   Error object shape: { code: string, message: string }
   *   Error codes: see ERROR_CODES
   * @param {Function} [options.onCancel] - Called if the user closes the picker without choosing a file
   *   (only in browsers that fire the input "cancel" event)
   * @param {string} [options.accept='.dat,.txt'] - File types shown in the picker
   */
  importFile({ onSuccess, onError, onCancel, accept = DEFAULT_ACCEPT } = {}) {
    if (typeof onSuccess !== 'function' || typeof onError !== 'function') {
      throw new TypeError(`${LIBRARY_NAME}: importFile requires onSuccess and onError functions`);
    }

    if (!isBrowser()) {
      onError({
        code: ERROR_CODES.SSR_ERROR,
        message: `${LIBRARY_NAME}: importFile cannot run in a server environment`
      });
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';

    const removeInput = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };
    const handleCancel = () => {
      if (typeof onCancel === 'function') onCancel();
    };

    // Fired by modern browsers when the user closes the picker without choosing.
    // Without this, canceled pickers would leave hidden inputs in the page.
    input.addEventListener('cancel', () => {
      removeInput();
      handleCancel();
    });

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      removeInput();

      if (!file) {
        handleCancel();
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        const result = parseFileContents(reader.result, {
          fields: this.#fields,
          delimiter: this.#delimiter,
          validate: this.#validate,
          migrate: this.#migrate
        });
        // Callbacks run outside any try/catch so that an error thrown by your
        // own onSuccess handler is not misreported as a file read error.
        if (result.ok) {
          onSuccess(result.data, result.fields);
        } else {
          onError(result.error);
        }
      };

      reader.onerror = () => {
        onError({ code: ERROR_CODES.READ_ERROR, message: 'Browser could not read the file' });
      };

      reader.readAsText(file);
    });

    document.body.appendChild(input);
    input.click();
  }
}

export default CFIOB;
