/**
 * FileBridge.js
 * Core class that bridges browser localStorage and portable data files.
 */

import LocalStore from './localStore.js';
import {
  buildHeader,
  parseHeader,
  validateHeader,
  migrateData
} from './headerParser.js';

const isClient = () => typeof window !== 'undefined' && typeof document !== 'undefined';

const DEFAULT_ACCEPT = '.dat,.txt';

/**
 * FileBridge
 *
 * @example
 * const bridge = new FileBridge({
 *   header: {
 *     fields: ['appId', 'system', 'version'],
 *     delimiter: '|',
 *     validate: ({ appId, system }) => appId === 'MYAPP' && system === 'CLOCK'
 *   },
 *   storage: { namespace: 'myApp:clock' }
 * });
 */
class FileBridge {
  /**
   * @param {Object} options
   * @param {Object} options.header - Header configuration
   * @param {string[]} options.header.fields - Ordered list of field names
   * @param {string} [options.header.delimiter='|'] - Character(s) separating header fields
   * @param {Function} options.header.validate - Receives parsed header fields, returns true if valid
   * @param {Function} [options.header.migrate] - Receives (fields, data), returns migrated data
   * @param {Object} [options.storage] - localStorage configuration
   * @param {string} [options.storage.namespace='filebridge'] - Prefix for all localStorage keys
   */
  constructor(options = {}) {
    this._validateOptions(options);

    this._fields = options.header.fields;
    this._delimiter = options.header.delimiter ?? '|';
    this._validateFn = options.header.validate;
    this._migrateFn = options.header.migrate;

    this.storage = new LocalStore(options.storage?.namespace ?? 'filebridge');
  }

  /**
   * Validates the options object passed to the constructor.
   * @param {Object} options
   */
  _validateOptions(options) {
    if (!options || !options.header) {
      throw new Error('FileBridge: options.header is required');
    }
    const { fields, delimiter, validate, migrate } = options.header;

    if (!Array.isArray(fields) || fields.length === 0) {
      throw new Error('FileBridge: options.header.fields must be a non-empty array');
    }
    if (!fields.every(f => typeof f === 'string' && f.length > 0)) {
      throw new Error('FileBridge: options.header.fields must contain only non-empty strings');
    }
    if (new Set(fields).size !== fields.length) {
      throw new Error('FileBridge: options.header.fields must not contain duplicates');
    }
    if (delimiter !== undefined && (typeof delimiter !== 'string' || delimiter.length === 0 || /[\r\n]/.test(delimiter))) {
      throw new Error('FileBridge: options.header.delimiter must be a non-empty string without line breaks');
    }
    if (typeof validate !== 'function') {
      throw new Error('FileBridge: options.header.validate must be a function');
    }
    if (migrate !== undefined && typeof migrate !== 'function') {
      throw new Error('FileBridge: options.header.migrate must be a function when provided');
    }
  }

  /**
   * Builds the text content of a FileBridge file without downloading it.
   *
   * @param {any} data - Data to export. Must be JSON serializable
   * @param {Object} headerValues - Values for each field defined in header.fields
   * @returns {string} The file content (header line, newline, JSON data)
   * @throws {Error} If a header value is missing or invalid, or data is not serializable
   */
  _buildContents(data, headerValues) {
    const headerLine = buildHeader(this._fields, headerValues, this._delimiter);
    const dataLine = JSON.stringify(data);
    if (dataLine === undefined) {
      throw new Error('FileBridge: data must be JSON serializable (got undefined, a function or a symbol)');
    }
    return `${headerLine}\n${dataLine}`;
  }

  /**
   * Parses and validates the text content of a FileBridge file.
   * Never throws; returns either the data or an error object.
   *
   * @param {string} contents - Raw text of the file
   * @returns {{ ok: true, data: any, fields: Object } | { ok: false, error: { code: string, message: string } }}
   */
  _parseContents(contents) {
    const fail = (code, message) => ({ ok: false, error: { code, message } });

    if (typeof contents !== 'string') {
      return fail('INVALID_FORMAT', 'File contents could not be read as text');
    }

    // Strip a UTF-8 byte order mark and accept Windows (CRLF) line endings,
    // which text editors often add when a user opens and saves the file.
    const text = contents.replace(/^﻿/, '');
    const newline = text.search(/\r?\n/);

    // Must have at least a header line and a data section
    if (newline === -1) {
      return fail('INVALID_FORMAT', 'File does not have the expected structure (missing header or data)');
    }

    const headerLine = text.slice(0, newline);
    // Everything after the header is the JSON data, so pretty-printed JSON also works.
    const dataSection = text.slice(newline).replace(/^\r?\n/, '');

    if (dataSection.trim() === '') {
      return fail('INVALID_FORMAT', 'File does not have the expected structure (missing header or data)');
    }

    // Parse the header
    const parsedFields = parseHeader(headerLine, this._fields, this._delimiter);
    if (!parsedFields) {
      return fail(
        'INVALID_FORMAT',
        `Header could not be parsed. Expected ${this._fields.length} fields separated by "${this._delimiter}"`
      );
    }

    // Validate the header
    const { valid, error } = validateHeader(parsedFields, this._validateFn);
    if (!valid) {
      return fail('INVALID_HEADER', error);
    }

    // Parse the data
    let data;
    try {
      data = JSON.parse(dataSection);
    } catch {
      return fail('INVALID_DATA', 'Data section of file could not be parsed as JSON');
    }

    // Run migration if provided
    try {
      data = migrateData(parsedFields, data, this._migrateFn);
    } catch (err) {
      return fail('INVALID_DATA', err.message);
    }

    return { ok: true, data, fields: parsedFields };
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
    if (!isClient()) return false;

    try {
      const fileContent = this._buildContents(data, headerValues);

      const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename || 'filebridge.dat';
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      // Revoking the URL synchronously can cancel the download in some browsers,
      // so release it once the click has been handled.
      setTimeout(() => URL.revokeObjectURL(url), 0);

      return true;
    } catch (err) {
      console.error('FileBridge: exportFile failed', err);
      return false;
    }
  }

  /**
   * Opens the browser file picker and imports a FileBridge file.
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
   *   Error codes: INVALID_FORMAT | INVALID_HEADER | INVALID_DATA | READ_ERROR | SSR_ERROR
   * @param {Function} [options.onCancel] - Called if the user closes the picker without choosing a file
   *   (only in browsers that fire the input "cancel" event)
   * @param {string} [options.accept='.dat,.txt'] - File types shown in the picker
   */
  importFile({ onSuccess, onError, onCancel, accept = DEFAULT_ACCEPT } = {}) {
    if (typeof onSuccess !== 'function' || typeof onError !== 'function') {
      throw new TypeError('FileBridge: importFile requires onSuccess and onError functions');
    }

    if (!isClient()) {
      onError({ code: 'SSR_ERROR', message: 'FileBridge: importFile cannot run in a server environment' });
      return;
    }

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';

    const cleanup = () => {
      if (input.parentNode) input.parentNode.removeChild(input);
    };

    // Fired by modern browsers when the user closes the picker without choosing.
    // Without this, cancelled pickers would leave hidden inputs in the page.
    input.addEventListener('cancel', () => {
      cleanup();
      if (typeof onCancel === 'function') onCancel();
    });

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      cleanup();

      if (!file) {
        if (typeof onCancel === 'function') onCancel();
        return;
      }

      const reader = new FileReader();

      reader.onload = () => {
        const result = this._parseContents(reader.result);
        // Callbacks run outside any try/catch so that an error thrown by your
        // own onSuccess handler is not misreported as a file read error.
        if (result.ok) {
          onSuccess(result.data, result.fields);
        } else {
          onError(result.error);
        }
      };

      reader.onerror = () => {
        onError({ code: 'READ_ERROR', message: 'Browser could not read the file' });
      };

      reader.readAsText(file);
    });

    document.body.appendChild(input);
    input.click();
  }
}

export default FileBridge;
