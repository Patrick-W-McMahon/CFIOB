# Changelog

All notable changes to ClientBridge (formerly FileBridge) are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Renamed

- **FileBridge is now ClientBridge.** The npm package is `clientbridge` (the name `filebridge` on npm belongs to an unrelated package). The main class is `ClientBridge`, and error messages start with `ClientBridge:`. `FileBridge` is still exported as a deprecated alias, so `import { FileBridge } from 'clientbridge'` keeps working.
- The default `localStorage` namespace is now `clientbridge`. If you relied on the default and want to keep data saved under the old prefix, pass `storage: { namespace: 'filebridge' }`.

### Fixed

- Files saved with Windows line endings (CRLF) or a byte order mark, for example after a user opens and saves them in a text editor, now import instead of failing header validation.
- Closing the file picker without choosing a file no longer leaves a hidden `<input>` element in the page.
- An error thrown inside your own `onSuccess` callback is no longer caught and reported to `onError` as a `READ_ERROR`.
- `exportFile` now refuses header values that contain the delimiter or a line break, which used to produce files that could never be imported.
- `exportFile` now refuses `undefined` data, which used to produce a file containing the text `undefined`.
- The download URL is released after the click instead of immediately, which could cancel the download in some browsers.
- `LocalStore`'s default namespace was misspelled `filebrige` and did not match the main class's default; both now use the same default.
- `LocalStore.clear()` now returns `false` if any key could not be removed.
- `LocalStore.keys()` now uses the standard Storage API (`length` / `key()`).

### Added

- `importFile` accepts an `accept` option for the file types shown in the picker, and an optional `onCancel` callback.
- Imported files may contain pretty-printed (multi-line) JSON.
- The constructor checks `delimiter`, `migrate` and duplicate or non-string `fields`, and throws a clear error.
- TypeScript type definitions (`index.d.ts`).
- A test suite using Node's built-in test runner (`npm test`).
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, this changelog, a README banner and diagrams.

### Changed

- `importFile` throws a `TypeError` if `onSuccess` or `onError` is not a function.
- `package.json` lists the published files and types and marks the package as side-effect free.

## [0.1.0]

- First version.
