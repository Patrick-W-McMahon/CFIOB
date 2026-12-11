/**
 * Type definitions for ClientBridge.
 */

/** Parsed header: one string value per configured field. */
export type HeaderFields<F extends string = string> = Record<F, string>;

export interface HeaderOptions<F extends string = string> {
  /** Ordered list of field names in the header line. */
  fields: readonly F[];
  /** Separator between header fields. Default: `'|'`. */
  delimiter?: string;
  /** Return exactly `true` to accept a file. Returning anything else, or throwing, rejects it. */
  validate: (fields: HeaderFields<F>) => boolean;
  /** Upgrade data from older file versions. Receives the parsed header and the parsed data. */
  migrate?: (fields: HeaderFields<F>, data: any) => any;
}

export interface ClientBridgeOptions<F extends string = string> {
  header: HeaderOptions<F>;
  storage?: {
    /** Prefix for all localStorage keys. Default: `'clientbridge'`. */
    namespace?: string;
  };
}

export type ClientBridgeErrorCode =
  | 'INVALID_FORMAT'
  | 'INVALID_HEADER'
  | 'INVALID_DATA'
  | 'READ_ERROR'
  | 'SSR_ERROR';

export interface ClientBridgeError {
  code: ClientBridgeErrorCode;
  message: string;
}

export interface ExportFileOptions<F extends string = string> {
  /** Any JSON-serializable value. */
  data: unknown;
  /** Name of the downloaded file. */
  filename: string;
  /** A value for every configured header field. */
  headerValues: Record<F, string | number | boolean>;
}

export interface ImportFileOptions<T = any, F extends string = string> {
  onSuccess: (data: T, headerFields: HeaderFields<F>) => void;
  onError: (error: ClientBridgeError) => void;
  /** Called when the user closes the picker without choosing a file (browsers that support the `cancel` event). */
  onCancel?: () => void;
  /** File types shown in the picker. Default: `'.dat,.txt'`. */
  accept?: string;
}

export class LocalStore {
  constructor(namespace?: string);
  readonly namespace: string;
  get<T = any>(key: string, fallback?: T): T;
  set(key: string, value: unknown): boolean;
  remove(key: string): boolean;
  keys(): string[];
  clear(): boolean;
}

export class ClientBridge<F extends string = string> {
  constructor(options: ClientBridgeOptions<F>);
  /** Namespaced localStorage helper for this bridge. */
  readonly storage: LocalStore;
  /** Triggers a file download. Returns `false` outside the browser or on error. */
  exportFile(options: ExportFileOptions<F>): boolean;
  /** Opens the file picker and imports a file. Call from a user gesture such as a click. */
  importFile<T = any>(options: ImportFileOptions<T, F>): void;
}

export default ClientBridge;

/** @deprecated Former name of ClientBridge, kept as an alias. Use ClientBridge instead. */
export { ClientBridge as FileBridge };

export function buildHeader(
  fields: readonly string[],
  headerValues: Record<string, unknown>,
  delimiter: string
): string;

export function parseHeader(
  headerLine: string,
  fields: readonly string[],
  delimiter: string
): Record<string, string> | null;

export function validateHeader(
  parsedFields: Record<string, string> | null,
  validateFn: (fields: Record<string, string>) => boolean
): { valid: boolean; error: string | null };

export function migrateData(
  parsedFields: Record<string, string>,
  data: any,
  migrateFn?: (fields: Record<string, string>, data: any) => any
): any;
