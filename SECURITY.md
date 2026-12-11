# Security Policy

## Supported versions

CFIOB is pre-1.0. Security fixes go into the latest release only.

| Version | Supported |
|---|---|
| Latest release | Yes |
| Older releases | No |

## Reporting a vulnerability

Open a [GitHub issue](https://github.com/Patrick-W-McMahon/CFIOB/issues) with a brief, non-sensitive description. Don't include private data, credentials, or details that would put users at risk. Where safe, include:

- what the problem is and what an attacker could do with it,
- a small synthetic example, if safe to share publicly,
- the CFIOB version and browser you used.

Say if the details need a private follow-up rather than posting them in the issue.

## Scope

CFIOB reads files that users choose and stores data in `localStorage`. Reports about how the library itself handles that data are in scope. Problems caused by an app using imported data unsafely (for example inserting it into the page as HTML) are the app's responsibility; the [Security notes](./README.md#security-notes) in the README describe how to avoid them.
