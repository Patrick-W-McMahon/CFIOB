# Contributing to ClientBridge

Thanks for taking the time to help. ClientBridge is a small library, and small, focused contributions are the easiest to review.

By taking part you agree to follow the [Code of Conduct](./CODE_OF_CONDUCT.md).

## Ways to help

- **Report a bug.** Open an issue with what you did, what you expected, what happened, and your browser and version. A small file that reproduces an import problem helps a lot.
- **Suggest a feature.** Open an issue first to talk it through before writing code, so we can agree it fits the library.
- **Improve the docs.** Typos, unclear wording and new recipes are always welcome.
- **Fix something.** Look for open issues, or send a fix for a bug you found.

Please don't report security problems in public issues. See [SECURITY.md](./SECURITY.md).

## Getting set up

You need [Node.js](https://nodejs.org/) 18 or newer. ClientBridge has no runtime dependencies.

```bash
git clone https://github.com/Patrick-W-McMahon/FileBrigde.git
cd FileBrigde
npm install
npm test
```

## Project layout

```mermaid
flowchart LR
    I["index.js<br/>public exports"] --> F["src/ClientBridge.js<br/>export / import files"]
    I --> L["src/localStore.js<br/>namespaced localStorage"]
    I --> H["src/headerParser.js<br/>build / parse / validate headers"]
    F --> L
    F --> H
    T["index.d.ts<br/>TypeScript types"] -. describes .-> I
```

| Path | What it holds |
|---|---|
| `index.js` | The package entry point and public exports. |
| `index.d.ts` | Hand-written TypeScript types. Update these when the public API changes. |
| `src/` | The library source. Plain JavaScript ES modules, no build step. |
| `test/` | Tests, run with Node's built-in test runner (`node --test`). `test/helpers.js` provides small fakes for `window`, `document`, `localStorage` and `FileReader`. |

## Making a change

1. Fork the repository and create a branch from `main`.
2. Make your change. Keep the library dependency-free and keep the public API backwards compatible where you can.
3. Add or update tests in `test/` for any behavior you change.
4. Run `npm test` and make sure everything passes.
5. Run `npm run format` to apply the project's [Prettier](https://prettier.io/) formatting.
6. Update `README.md`, `index.d.ts` and `CHANGELOG.md` (under **Unreleased**) if the change affects users.
7. Open a pull request that explains what changed and why.

## Style

- ES modules and modern JavaScript, no transpilation.
- JSDoc comments on public methods.
- Error messages start with `ClientBridge:` so users can tell where they came from.
- Anything that touches browser APIs must also behave safely on the server (return `false`, return a fallback or call `onError`, never throw).
