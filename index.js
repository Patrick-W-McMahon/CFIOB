/**
 * ClientBridge
 * A lightweight JavaScript library for bridging browser localStorage
 * and portable data files.
 *
 * https://github.com/Patrick-W-McMahon/FileBrigde
 */

export { default } from './src/ClientBridge.js';
export { default as ClientBridge } from './src/ClientBridge.js';
/** @deprecated Former name of ClientBridge, kept as an alias. Use ClientBridge instead. */
export { default as FileBridge } from './src/ClientBridge.js';
export { default as LocalStore } from './src/localStore.js';
export { buildHeader, parseHeader, validateHeader, migrateData } from './src/headerParser.js';
