<p align="center">
  <img src=".github/assets/banner.svg" alt="CFIOB, Client File IO Bridge: portable browser data, no backend required" width="100%">
</p>

<p align="center">
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="Zero dependencies">
  <img src="https://img.shields.io/badge/types-included-informational.svg" alt="TypeScript types included">
</p>

# CFIOB: Client File IO Bridge

> **Formerly FileBridge.** The library was renamed to CFIOB, short for Client File IO Bridge. The old `FileBridge` class name still works as an alias; see the [changelog](./CHANGELOG.md).

CFIOB (Client File IO Bridge) is a small, dependency-free JavaScript library that lets a web app save its data to a file the user keeps, and load that file back later, on the same device or a different one. It also gives you a tidy, namespaced wrapper around `localStorage`.

You define a header for your files, CFIOB checks every imported file against it before touching your data, and an optional `migrate` hook upgrades files written by older versions of your app.

---

## Contents

- [Why CFIOB?](#why-cfiob)
- [Installation](#installation)
- [Quick start](#quick-start)
- [How it works](#how-it-works)
- [API reference](#api-reference)
- [Header validation](#header-validation)
- [File version migration](#file-version-migration)
- [File format](#file-format)
- [Recipes](#recipes)
- [TypeScript](#typescript)
- [SSR and server-side rendering](#ssr-and-server-side-rendering)
- [Security notes](#security-notes)
- [Browser support](#browser-support)
- [Contributing](#contributing)
- [License](#license)

---

## Why CFIOB?

Most web apps that store user data either need a backend database, or lose everything when the user clears their browser. CFIOB takes a different approach:

- **No backend required.** All data stays on the user's device.
- **Portable.** Users export their data to a file and import it in any other browser or device.
- **Validated.** Every imported file is checked against your header format before any data is loaded.
- **Versioned.** Built-in support for migrating older file formats to newer ones.
- **Framework agnostic.** Works with React, Vue, Svelte, plain JavaScript or anything else.
- **Tiny.** No dependencies, ES modules, TypeScript types included.

---

## Installation

```bash
npm install cfiob
```

Then import it:

```js
import CFIOB from 'cfiob';
```

CFIOB ships as an ES module, so use it with a bundler (Vite, webpack, Rollup, esbuild and so on) or a `<script type="module">` tag.

You can also install the latest code straight from GitHub:

```bash
npm install github:Patrick-W-McMahon/CFIOB
```

---

## Quick start

```js
import CFIOB from 'cfiob';

// 1. Create an instance with your header configuration
const bridge = new CFIOB({
  header: {
    fields: ['appId', 'systemCode', 'version'],
    delimiter: '|',
    validate: (fields) => fields.appId === 'MYAPP' && fields.systemCode === 'SETTINGS'
  },
  storage: { namespace: 'myApp:settings' }
});

// 2. Keep working data in localStorage
bridge.storage.set('settings', { theme: 'dark', fontSize: 14 });

// 3. Export it to a file (call this from a button click)
bridge.exportFile({
  data: bridge.storage.get('settings'),
  filename: 'my_settings.dat',
  headerValues: { appId: 'MYAPP', systemCode: 'SETTINGS', version: '1' }
});

// 4. Import a file (also from a button click)
bridge.importFile({
  onSuccess: (data, headerFields) => {
    bridge.storage.set('settings', data);
  },
  onError: (err) => {
    console.error(`Import failed (${err.code}): ${err.message}`);
  }
});
```

---

## How it works

CFIOB connects three places your data can live: the running app, the browser's `localStorage`, and a file on the user's disk. You decide which of them you use.

```mermaid
flowchart LR
    subgraph Browser
        A["Your app<br/>(runtime state, Redux, signals...)"]
        B[("localStorage<br/>bridge.storage")]
    end
    C["Portable file<br/>my_data.dat"]

    A -- "storage.set()" --> B
    B -- "storage.get()" --> A
    A -- "exportFile()" --> C
    C -- "importFile()" --> A
```

### Exporting

```mermaid
sequenceDiagram
    participant App as Your app
    participant FB as CFIOB
    participant Browser
    App->>FB: exportFile({ data, filename, headerValues })
    FB->>FB: Build header line from headerValues
    FB->>FB: Serialize data with JSON.stringify
    FB->>Browser: Create a Blob and click a hidden download link
    Browser-->>App: File is saved to the user's downloads
    FB-->>App: returns true (or false on error / on the server)
```

### Importing

Every import goes through the same checks, in order. Your `onSuccess` callback only runs if all of them pass.

```mermaid
flowchart TD
    Start(["importFile()"]) --> Picker[User picks a file]
    Picker -->|closes the picker| Cancel([onCancel])
    Picker --> Read[Read file as text]
    Read -->|browser read failure| E1([onError: READ_ERROR])
    Read --> Split{Header line and<br/>data section present?}
    Split -->|no| E2([onError: INVALID_FORMAT])
    Split -->|yes| Parse{Header has the<br/>expected field count?}
    Parse -->|no| E2
    Parse -->|yes| Validate{"validate(fields)<br/>returns true?"}
    Validate -->|no or throws| E3([onError: INVALID_HEADER])
    Validate -->|yes| Json{Data is valid JSON?}
    Json -->|no| E4([onError: INVALID_DATA])
    Json -->|yes| Migrate{"migrate(fields, data)<br/>if provided"}
    Migrate -->|throws| E4
    Migrate -->|ok| Done([onSuccess: data, fields])
```

---

## API reference

### `new CFIOB(options)`

Creates a CFIOB instance. Throws an `Error` straight away if the options are invalid, so configuration mistakes show up during development.

| Option | Type | Required | Description |
|---|---|---|---|
| `header.fields` | `string[]` | Yes | Ordered list of field names in the header. Must be non-empty, unique strings. |
| `header.delimiter` | `string` | No | Separator between header fields. Default: `\|`. Must not be empty or contain a line break. |
| `header.validate` | `(fields) => boolean` | Yes | Receives the parsed header fields. Return exactly `true` to accept the file. |
| `header.migrate` | `(fields, data) => any` | No | Upgrades data from older file versions. See [File version migration](#file-version-migration). |
| `storage.namespace` | `string` | No | Prefix for all `localStorage` keys. Must be a non-empty string. Default: `cfiob`. |

---

### `bridge.exportFile(options)` → `boolean`

Builds the file and triggers a download in the browser.

```js
bridge.exportFile({
  data: myData,            // any JSON-serializable value
  filename: 'export.dat',  // name of the downloaded file
  headerValues: {          // a value for every field in header.fields
    appId: 'MYAPP',
    systemCode: 'CLOCK',
    version: '2'
  }
});
```

| Option | Type | Required | Description |
|---|---|---|---|
| `data` | `any` | Yes | The data to export. Must be JSON serializable (not `undefined`, a function or a symbol). |
| `filename` | `string` | Yes | File name for the download. |
| `headerValues` | `Object` | Yes | A value for each header field. Values are converted to strings and must not contain the delimiter or a line break. |

Returns `true` when the download was started. Returns `false` on the server, or if building the file failed (for example a missing header value); the reason is logged with `console.error`.

---

### `bridge.importFile(options)`

Opens the browser's file picker and imports the chosen file. Browsers only open a file picker in response to a user action, so call this from a click or key handler.

```js
bridge.importFile({
  onSuccess: (data, headerFields) => { /* use the data */ },
  onError: (err) => { /* err.code, err.message */ },
  onCancel: () => { /* optional: user closed the picker */ },
  accept: '.dat,.txt'   // optional: file types shown in the picker
});
```

| Option | Type | Required | Description |
|---|---|---|---|
| `onSuccess` | `(data, headerFields) => void` | Yes | Called with your data (after migration) and the parsed header. |
| `onError` | `(error) => void` | Yes | Called with `{ code, message }` if the import fails at any stage. |
| `onCancel` | `() => void` | No | Called if the user closes the picker without choosing a file, in browsers that report this. |
| `accept` | `string` | No | File types shown in the picker. Default: `'.dat,.txt'`. Match it to the extension you use in `exportFile`. |

**Error codes**

| Code | Meaning |
|---|---|
| `INVALID_FORMAT` | The file is missing its header line or data, or the header has the wrong number of fields. |
| `INVALID_HEADER` | The header did not pass your `validate` function. |
| `INVALID_DATA` | The data could not be parsed as JSON, or your `migrate` function threw. |
| `READ_ERROR` | The browser could not read the file. |
| `SSR_ERROR` | `importFile` was called outside the browser. |

The codes are also exported as constants, so a typo in a code name fails loudly instead of silently never matching:

```js
import { ERROR_CODES } from 'cfiob';

if (error.code === ERROR_CODES.INVALID_HEADER) {
  alert('That file belongs to a different app.');
}
```

Errors thrown by your own `onSuccess` callback are not caught by CFIOB, so they surface normally in the console instead of being reported as a file problem.

---

### `bridge.storage`

Every CFIOB instance has a `LocalStore` at `bridge.storage`. All keys are prefixed with your namespace (`namespace:key`), values are stored as JSON, and every method fails safely on the server or when `localStorage` is blocked.

| Method | Returns | Description |
|---|---|---|
| `get(key, fallback = null)` | `any` | Reads and parses a value. Returns `fallback` if the key is missing, holds `null`, or holds corrupted JSON. |
| `set(key, value)` | `boolean` | Writes a JSON-serializable value. `false` if storage is unavailable or full. |
| `remove(key)` | `boolean` | Removes one key. |
| `keys()` | `string[]` | Lists unambiguous keys, without the namespace prefix. |
| `clear()` | `boolean` | Removes unambiguous keys. Returns `false` if storage is unavailable, a removal fails, or ambiguous keys were skipped. |

For new data, use colons in namespaces if helpful (for example `app:clock`), but not in the individual keys. The original `namespace:key` format cannot tell a colon in a key from a longer namespace. CFIOB keeps existing addresses unchanged and skips those ambiguous entries in bulk operations. Use `get()` with an exact known legacy key, then move it only after confirming which app feature owns it.

```js
const settings = bridge.storage.get('settings', { theme: 'light' });
bridge.storage.set('settings', { ...settings, theme: 'dark' });
bridge.storage.keys();   // ['settings']
bridge.storage.clear();  // removes unambiguous keys; see the return value above
```

`LocalStore` can also be used on its own:

```js
import { LocalStore } from 'cfiob';

const store = new LocalStore('myApp:prefs');
store.set('lastOpened', Date.now());
```

---

### Low-level helpers

The header helpers CFIOB uses internally are exported too, if you want to build or check headers yourself:

```js
import { buildHeader, parseHeader, validateHeader, migrateData } from 'cfiob';

buildHeader(['appId', 'version'], { appId: 'MYAPP', version: 2 }, '|'); // 'MYAPP|2'
parseHeader('MYAPP|2', ['appId', 'version'], '|');                    // { appId: 'MYAPP', version: '2' }
```

---

## Header validation

The `validate` function is your gatekeeper. It receives the header as an object built from your `fields` and the header line. Return `true` to accept the file; return anything else, or throw, to reject it with `INVALID_HEADER`.

Header values are always strings when they reach `validate`, so compare versions with `Number(version)` rather than `version === 1`.

```js
const bridge = new CFIOB({
  header: {
    fields: ['appId', 'systemCode', 'version'],
    validate: ({ appId, systemCode, version }) =>
      appId === 'MYAPP' &&
      ['CLOCK', 'SETTINGS'].includes(systemCode) &&
      Number(version) >= 1
  }
});
```

---

## File version migration

When your data format changes, use `migrate` to upgrade older files on import. It runs after validation and JSON parsing, and whatever it returns is what `onSuccess` receives.

```mermaid
flowchart LR
    V1["File written by v1<br/>{ timers: { a: {...}, b: {...} } }"] --> M["migrate(fields, data)"]
    V2["File written by v2<br/>[ {...}, {...} ]"] --> M
    M --> Out["Data in the v2 shape<br/>passed to onSuccess"]
```

```js
const bridge = new CFIOB({
  header: {
    fields: ['appId', 'systemCode', 'version'],
    validate: ({ appId }) => appId === 'MYAPP',
    migrate: ({ version }, data) => {
      if (version === '1') {
        // v1 stored timers as an object, v2 uses an array
        return Object.values(data.timers);
      }
      return data;
    }
  }
});
```

---

## File format

CFIOB files are plain UTF-8 text:

```
MYAPP|CLOCK|1
[{"id":1,"label":"Morning PT","hours":0,"minutes":30,"seconds":0}]
```

```mermaid
flowchart TB
    subgraph File["my_timers.dat"]
        H["Line 1: header<br/>MYAPP | CLOCK | 1<br/>(your fields, joined by the delimiter)"]
        D["Line 2 onward: data<br/>[{ #quot;id#quot;: 1, #quot;label#quot;: #quot;Morning PT#quot; }]<br/>(JSON)"]
    end
    H --- D
```

- **Line 1** is the header: your fields joined by the delimiter.
- **Everything after it** is your data as JSON. CFIOB writes it on one line, but also reads pretty-printed JSON.
- Windows line endings and a leading byte order mark are accepted, so a file that a user opened and saved in a text editor still imports.

The format is easy to read in a text editor and easy to produce or parse in any language, if a user ever needs their data outside your app.

---

## Recipes

### React

```jsx
import { useState } from 'react';
import CFIOB from 'cfiob';

const bridge = new CFIOB({
  header: {
    fields: ['appId', 'system', 'version'],
    validate: ({ appId, system }) => appId === 'MYAPP' && system === 'TODOS'
  },
  storage: { namespace: 'myApp:todos' }
});

export function BackupButtons() {
  const [todos, setTodos] = useState(() => bridge.storage.get('todos', []));
  const [error, setError] = useState(null);

  const save = () =>
    bridge.exportFile({
      data: todos,
      filename: 'todos.dat',
      headerValues: { appId: 'MYAPP', system: 'TODOS', version: '1' }
    });

  const load = () =>
    bridge.importFile({
      onSuccess: (data) => {
        bridge.storage.set('todos', data);
        setTodos(data);
        setError(null);
      },
      onError: (err) => setError(err.message)
    });

  return (
    <>
      <button onClick={save}>Save to file</button>
      <button onClick={load}>Load from file</button>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
```

### Plain JavaScript

```html
<button id="export">Export</button>
<button id="import">Import</button>

<script type="module">
  import CFIOB from './node_modules/cfiob/index.js';

  const bridge = new CFIOB({
    header: { fields: ['appId', 'version'], validate: (f) => f.appId === 'NOTES' },
    storage: { namespace: 'notes' }
  });

  document.getElementById('export').addEventListener('click', () => {
    bridge.exportFile({
      data: bridge.storage.get('notes', []),
      filename: 'notes.dat',
      headerValues: { appId: 'NOTES', version: 1 }
    });
  });

  document.getElementById('import').addEventListener('click', () => {
    bridge.importFile({
      onSuccess: (notes) => bridge.storage.set('notes', notes),
      onError: (err) => alert(`Could not load file: ${err.message}`)
    });
  });
</script>
```

### Promise wrapper

`importFile` uses callbacks. If you prefer `async`/`await`, wrap it once:

```js
const importAsync = (bridge, options = {}) =>
  new Promise((resolve, reject) => {
    bridge.importFile({
      ...options,
      onSuccess: (data, fields) => resolve({ data, fields }),
      onError: reject,
      onCancel: () => resolve(null)
    });
  });

const result = await importAsync(bridge);
if (result) console.log(result.data);
```

### Several subsystems in one app

Create one CFIOB per kind of data, each with its own header and namespace, so a settings file can't be loaded as a timers file:

```js
const clockBridge = new CFIOB({
  header: { fields: ['appId', 'system', 'version'], validate: (f) => f.system === 'CLOCK' },
  storage: { namespace: 'myApp:clock' }
});

const settingsBridge = new CFIOB({
  header: { fields: ['appId', 'system', 'version'], validate: (f) => f.system === 'SETTINGS' },
  storage: { namespace: 'myApp:settings' }
});
```

---

## TypeScript

Types ship with the package. Pass `fields` as a `const` array to get typed header fields:

```ts
import CFIOB, { type CFIOBError } from 'cfiob';

interface Settings { theme: 'light' | 'dark'; fontSize: number }

const bridge = new CFIOB({
  header: {
    fields: ['appId', 'version'] as const,
    validate: (f) => f.appId === 'MYAPP'   // f is { appId: string; version: string }
  }
});

bridge.importFile<Settings>({
  onSuccess: (settings) => console.log(settings.theme),
  onError: (err: CFIOBError) => console.error(err.code)
});
```

---

## SSR and server-side rendering

CFIOB is built for the browser, but it is safe to import and call in server-rendered apps (Next.js, Nuxt, SvelteKit, Remix and so on). On the server:

- `exportFile` returns `false`.
- `importFile` calls `onError` with code `SSR_ERROR`.
- `storage.get` returns the fallback, and `set`, `remove` and `clear` return `false`.

Nothing throws, so you don't need special guards.

---

## Security notes

An imported file comes from outside your app, and the user (or anyone who sent them the file) can edit it.

- A passing header only proves the file looks like one of yours. **Check the shape of the data** before you use it, for example with a schema library such as Zod or Valibot, or a hand-written check inside `migrate` or `onSuccess`.
- Never insert imported strings into the page as HTML (`innerHTML`, `dangerouslySetInnerHTML`) without escaping them.
- Files are plain text and are not encrypted. Don't export secrets such as passwords or tokens.
- `localStorage` is readable by any script on your origin. Store only data you'd be comfortable exposing to your own pages.

To report a security problem in CFIOB itself, see [SECURITY.md](./SECURITY.md).

---

## Browser support

CFIOB uses `localStorage`, `FileReader`, `Blob` and `URL.createObjectURL`, which every modern browser supports. It's written in modern JavaScript (ES2020, including optional chaining and `??`); if you target very old browsers, let your bundler transpile it. The `onCancel` callback relies on the input `cancel` event, available in current Chrome, Edge, Firefox and Safari.

---

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](./CONTRIBUTING.md) to get set up, and note that this project follows a [Code of Conduct](./CODE_OF_CONDUCT.md). Changes are listed in [CHANGELOG.md](./CHANGELOG.md).

---

## License

MIT. See [LICENSE](./LICENSE) for details.
