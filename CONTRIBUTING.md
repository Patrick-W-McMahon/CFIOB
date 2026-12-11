# Contributing to CFIOB

Thanks for taking the time to help. CFIOB is a small library, and small, focused contributions are the easiest to review.

By taking part you agree to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Ways to help

- **Report a bug.** Open an issue with what you did, what you expected, what happened, and your browser and version. A small file that reproduces an import problem helps a lot.
- **Suggest a feature.** Open an issue first to talk it through before writing code, so we can agree it fits the library.
- **Improve the docs.** Typos, unclear wording and new recipes are always welcome.
- **Fix something.** Look for open issues, or send a fix for a bug you found.

For a security concern, follow [SECURITY.md](./SECURITY.md) before posting details. Use synthetic examples rather than real exports or private data.

## Getting set up

You need [Node.js](https://nodejs.org/) 18 or newer. CFIOB has no runtime dependencies.

```bash
git clone https://github.com/Patrick-W-McMahon/CFIOB.git
cd CFIOB
npm test
```

## Project layout

```mermaid
flowchart LR
    I["index.js<br/>public exports"] --> F["src/CFIOB.js<br/>export / import files"]
    I --> L["src/LocalStore.js<br/>namespaced localStorage"]
    I --> H["src/headerParser.js<br/>build / parse / validate headers"]
    F --> L
    F --> FF["src/fileFormat.js<br/>build / parse file text"]
    FF --> H
    C["src/constants.js<br/>defaults and error codes"] -.-> F
    C -.-> L
    C -.-> FF
    T["index.d.ts<br/>TypeScript types"] -. describes .-> I
```

| Path | What it holds |
|---|---|
| `index.js` | The package entry point and public exports. |
| `index.d.ts` | Hand-written TypeScript types. Update these when the public API changes. |
| `src/` | The library source. Plain JavaScript ES modules, no build step. |
| `src/constants.js` | Shared defaults (delimiter, namespace, file name) and `ERROR_CODES`. |
| `src/environment.js` | `isBrowser()`, the one check for whether browser APIs are available. |
| `src/fileFormat.js` | Pure functions that build and parse the text of a file. No browser APIs. |
| `test/` | Tests, run with Node's built-in test runner (`node --test`). `test/helpers.js` provides small fakes for `window`, `document`, `localStorage` and `FileReader`. |

## Making a change

1. Fork the repository and create a branch from `main`.
2. Make your change. Keep the library dependency-free and keep the public API backwards compatible where you can.
3. Add or update tests in `test/` for any behavior you change.
4. Run `npm test` and make sure everything passes.
5. If formatting needs work, install the development tools with `npm install` and run `npm run format`. Keep the diff focused.
6. Update `README.md`, `index.d.ts` and `CHANGELOG.md` (under **Unreleased**) if the change affects users.
7. Open a pull request that explains what changed and why.

## Style

- ES modules and modern JavaScript, no transpilation.
- JSDoc comments on public methods.
- Error messages start with `CFIOB:` (the `LIBRARY_NAME` constant) so users can tell where they came from.

### Naming conventions

CFIOB follows the conventions common to React and most JavaScript libraries:

| Kind | Convention | Examples |
|---|---|---|
| Classes and TypeScript types | PascalCase | `LocalStore`, `CFIOBOptions`, `HeaderFields` |
| Functions, methods and variables | camelCase | `buildHeader`, `exportFile`, `headerValues` |
| Module-level constants | UPPER_SNAKE_CASE | `DEFAULT_DELIMITER`, `ERROR_CODES` |
| Private fields and methods | `#` private class members | `#fields`, `#buildKey()` |
| Files that export a class | Named after the class | `CFIOB.js`, `LocalStore.js` |
| Other files | camelCase | `headerParser.js`, `fileFormat.js` |
| Test files | Source file name plus `.test.js` | `LocalStore.test.js` |

`CFIOB` is an acronym used as a brand name, so it stays in capitals, the same way `JSON` and `URL` do. Use US English spelling (for example "behavior", "canceled").
- Anything that touches browser APIs must also behave safely on the server (return `false`, return a fallback or call `onError`, never throw).
