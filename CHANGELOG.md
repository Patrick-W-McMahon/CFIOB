# Changelog

All notable changes to CFIOB (formerly FileBridge) are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Renamed

- **FileBridge is now CFIOB (Client File IO Bridge).** The npm package is `cfiob` (the name `filebridge` on npm belongs to an unrelated package). The main class is `CFIOB`, and error messages start with `CFIOB:`. `FileBridge` is still exported as a deprecated alias, so `import { FileBridge } from 'cfiob'` keeps working.
- The default `localStorage` namespace is now `cfiob`. If you relied on the default and want to keep data saved under the old prefix, pass `storage: { namespace: 'filebridge' }`.

### Fixed

- Files saved with Windows line endings (CRLF) or a byte order mark, for example after a user opens and saves them in a text editor, now import instead of failing header validation.
- Closing the file picker without choosing a file no longer leaves a hidden `<input>` element in the page.
- An error thrown inside your own `onSuccess` callback is no longer caught and reported to `onError` as a `READ_ERROR`.
- `exportFile` now refuses header values that contain the delimiter or a line break, which used to produce files that could never be imported.
- `exportFile` now refuses `undefined` data, which used to produce a file containing the text `undefined`.
- The download URL is released after the click instead of immediately, which could cancel the download in some browsers.
- `LocalStore`'s default namespace was misspelled `filebrige` and did not match the main class's default; both now use the same default.
- `LocalStore.clear()` returns `false` if storage is blocked, a removal fails, or a potentially nested namespace key was skipped. `keys()` also skips ambiguous legacy entries without changing any existing storage addresses.
- Single-field empty headers now re-import correctly. Header construction rejects ambiguous multi-character delimiter boundaries and an initial byte order mark rather than silently changing the decoded value.
- `LocalStore.keys()` now uses the standard Storage API (`length` / `key()`).
- An empty `storage.namespace` (or an empty or non-string `LocalStore` namespace) now throws a clear error. It used to save keys as `:key`, which could collide with other code.
- `LocalStore` now uses the same browser check as the rest of the library (both `window` and `document`).
- The TypeScript type of `LocalStore.get(key)` now says it can return `null` when no fallback is given.

### Added

- `ERROR_CODES`, a frozen object of every error code (for example `ERROR_CODES.INVALID_HEADER`).
- `cfiob/package.json` can be imported, for tools that read the package version.
- `importFile` accepts an `accept` option for the file types shown in the picker, and an optional `onCancel` callback.
- Imported files may contain pretty-printed (multi-line) JSON.
- The constructor checks `delimiter`, `migrate` and duplicate or non-string `fields`, and throws a clear error.
- TypeScript type definitions (`index.d.ts`).
- A test suite using Node's built-in test runner (`npm test`).
- `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, this changelog, a README banner and diagrams.

### Changed

- `importFile` throws a `TypeError` if `onSuccess` or `onError` is not a function.
- Internal settings are now private class fields (`#fields` and so on) instead of underscore properties. They were never part of the public API, but code that reached into `bridge._fields` or similar will no longer see them.
- Source files follow one naming convention (see `CONTRIBUTING.md`); `src/localStore.js` is now `src/LocalStore.js`. Deep imports were already blocked by the `exports` map, so this does not affect users.
- Log and error messages all start with `CFIOB:`.
- `package.json` lists the published files and types and marks the package as side-effect free.

## [0.1.0]

- First version.
