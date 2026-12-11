# Security Policy

## Supported versions

CFIOB is pre-1.0. Security fixes go into the latest release only.

| Version | Supported |
|---|---|
| Latest release | Yes |
| Older releases | No |

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Report it privately through GitHub instead: go to this repository's **Security** tab and choose **Report a vulnerability**. Include:

- what the problem is and what an attacker could do with it,
- the steps or a small file or code sample that reproduces it,
- the CFIOB version and browser you used.

If you don't see **Report a vulnerability** there, open an issue that only asks the maintainer, [@Patrick-W-McMahon](https://github.com/Patrick-W-McMahon), to get in touch about a security problem, with no details, and he'll set up a private way to share them.

You should get a first reply within a week. Once the problem is confirmed, a fix will be prepared and released, and you'll be credited in the release notes unless you'd rather not be.

## Scope

CFIOB reads files that users choose and stores data in `localStorage`. Reports about how the library itself handles that data are in scope. Problems caused by an app using imported data unsafely (for example inserting it into the page as HTML) are the app's responsibility; the [Security notes](./README.md#security-notes) in the README describe how to avoid them.
