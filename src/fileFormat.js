/**
 * fileFormat.js
 * Builds and parses the text content of a CFIOB file.
 * These functions are pure (no browser APIs), so they are easy to test.
 */

import { ERROR_CODES, LIBRARY_NAME } from './constants.js';
import { buildHeader, parseHeader, validateHeader, migrateData } from './headerParser.js';

/**
 * Builds the text content of a CFIOB file.
 *
 * @param {Object} params
 * @param {string[]} params.fields - Ordered header field names
 * @param {string} params.delimiter - Separator between header fields
 * @param {Object} params.headerValues - A value for each header field
 * @param {any} params.data - JSON-serializable data
 * @returns {string} The header line, a newline, then the data as JSON
 * @throws {Error} If a header value is missing or invalid, or the data is not serializable
 */
export const buildFileContents = ({ fields, delimiter, headerValues, data }) => {
  const headerLine = buildHeader(fields, headerValues, delimiter);
  const dataLine = JSON.stringify(data);
  if (dataLine === undefined) {
    throw new Error(
      `${LIBRARY_NAME}: data must be JSON serializable (got undefined, a function or a symbol)`
    );
  }
  return `${headerLine}\n${dataLine}`;
};

/**
 * Parses and validates the text content of a CFIOB file. Never throws.
 *
 * @param {string} contents - Raw text of the file
 * @param {Object} params
 * @param {string[]} params.fields - Ordered header field names
 * @param {string} params.delimiter - Separator between header fields
 * @param {Function} params.validate - Receives the parsed header, returns true to accept
 * @param {Function} [params.migrate] - Receives (fields, data), returns upgraded data
 * @returns {{ ok: true, data: any, fields: Object } | { ok: false, error: { code: string, message: string } }}
 */
export const parseFileContents = (contents, { fields, delimiter, validate, migrate }) => {
  const fail = (code, message) => ({ ok: false, error: { code, message } });
  const missingSections = 'File does not have the expected structure (missing header or data)';

  if (typeof contents !== 'string') {
    return fail(ERROR_CODES.INVALID_FORMAT, 'File contents could not be read as text');
  }

  // Strip a UTF-8 byte order mark and accept Windows (CRLF) line endings,
  // which text editors often add when a user opens and saves the file.
  const text = contents.replace(/^\uFEFF/, '');
  const newlineIndex = text.search(/\r?\n/);

  // Must have a header line and a data section
  if (newlineIndex === -1) {
    return fail(ERROR_CODES.INVALID_FORMAT, missingSections);
  }

  const headerLine = text.slice(0, newlineIndex);
  // Everything after the header is the JSON data, so pretty-printed JSON also works.
  const dataSection = text.slice(newlineIndex).replace(/^\r?\n/, '');

  if (dataSection.trim() === '') {
    return fail(ERROR_CODES.INVALID_FORMAT, missingSections);
  }

  const parsedFields = parseHeader(headerLine, fields, delimiter);
  if (!parsedFields) {
    return fail(
      ERROR_CODES.INVALID_FORMAT,
      `Header could not be parsed. Expected ${fields.length} fields separated by "${delimiter}"`
    );
  }

  const { valid, error } = validateHeader(parsedFields, validate);
  if (!valid) {
    return fail(ERROR_CODES.INVALID_HEADER, error);
  }

  let data;
  try {
    data = JSON.parse(dataSection);
  } catch {
    return fail(ERROR_CODES.INVALID_DATA, 'Data section of file could not be parsed as JSON');
  }

  try {
    data = migrateData(parsedFields, data, migrate);
  } catch (err) {
    return fail(ERROR_CODES.INVALID_DATA, err.message);
  }

  return { ok: true, data, fields: parsedFields };
};
