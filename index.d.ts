/**
 * Type definitions for CFIOB.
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

export interface CFIOBOptions<F extends string = string> {
  header: HeaderOptions<F>;
  storage?: {
    /** Prefix for all localStorage keys. Default: `'cfiob'`. */
    namespace?: string;
  };
}

export type CFIOBErrorCode =
  | 'INVALID_FORMAT'
  | 'INVALID_HEADER'
  | 'INVALID_DATA'
  | 'READ_ERROR'
  | 'SSR_ERROR';

/** Every error code that `importFile` can report, for comparisons like `error.code === ERROR_CODES.INVALID_HEADER`. */
export const ERROR_CODES: Readonly<{ [K in CFIOBErrorCode]: K }>;

export interface CFIOBError {
  code: CFIOBErrorCode;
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
  onError: (error: CFIOBError) => void;
  /** Called when the user closes the picker without choosing a file (browsers that support the `cancel` event). */
  onCancel?: () => void;
  /** File types shown in the picker. Default: `'.dat,.txt'`. */
  accept?: string;
}

export class LocalStore {
  constructor(namespace?: string);
  readonly namespace: string;
  /** Returns the stored value, or `null` if the key is missing, unreadable or outside the browser. */
  get<T = any>(key: string): T | null;
  /** Returns the stored value, or `fallback` if the key is missing, unreadable or outside the browser. */
  get<T = any>(key: string, fallback: T): T;
  set(key: string, value: unknown): boolean;
  remove(key: string): boolean;
  /** Lists unambiguous keys, excluding ambiguous legacy keys with colons. */
  keys(): string[];
  /** Clears unambiguous keys; false on failure or if ambiguous keys were skipped. */
  clear(): boolean;
}

export class CFIOB<F extends string = string> {
  constructor(options: CFIOBOptions<F>);
  /** Namespaced localStorage helper for this bridge. */
  readonly storage: LocalStore;
  /** Triggers a file download. Returns `false` outside the browser or on error. */
  exportFile(options: ExportFileOptions<F>): boolean;
  /** Opens the file picker and imports a file. Call from a user gesture such as a click. */
  importFile<T = any>(options: ImportFileOptions<T, F>): void;
}

export default CFIOB;

/** @deprecated Former name of CFIOB, kept as an alias. Use CFIOB instead. */
export { CFIOB as FileBridge };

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
