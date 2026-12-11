/**
 * CFIOB (Client File IO Bridge), formerly FileBridge
 * A lightweight JavaScript library for bridging browser localStorage
 * and portable data files.
 *
 * https://github.com/Patrick-W-McMahon/CFIOB
 */

export { default } from './src/CFIOB.js';
export { default as CFIOB } from './src/CFIOB.js';
/** @deprecated Former name of CFIOB, kept as an alias. Use CFIOB instead. */
export { default as FileBridge } from './src/CFIOB.js';
export { default as LocalStore } from './src/LocalStore.js';
export { ERROR_CODES } from './src/constants.js';
export { buildHeader, parseHeader, validateHeader, migrateData } from './src/headerParser.js';
