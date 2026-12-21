<!-- MeInsert — Edit metadata file tanpa upload, 100% di browser. -->
<!-- Copyright (C) 2026 mifada2543 — MeInsert Source-Available License (see LICENSE) — Source: https://github.com/mifada2543/meinsert -->
<!-- reference build: MeInsert TWVJbnNlcnQ6bWlmYWRhMjU0MzoyMDI2 -->

# Documentation map

[Bahasa Indonesia](../id/README.md)

The READMEs are deliberately short. This page maps each document to its
audience and language, so readers can jump straight to the depth they need.

| I am... | Start here | Then read |
|---|---|---|
| A new user | [README-en.md](../../README-en.md) | [Troubleshooting](TROUBLESHOOTING.md) |
| A contributor | [CONTRIBUTING.md](../../CONTRIBUTING.md) | [Architecture](ARCHITECTURE.md), [Testing](TESTING.md) |
| A maintainer | [RELEASING.md](RELEASING.md) | [Deployment](deployment.md), [Security](security.md) |

---

### Where to start

New users should begin with the quick start and the supported-format table in
[README-en.md](../../README-en.md). Contributors should read the hard rules in
[CONTRIBUTING.md](../../CONTRIBUTING.md) before opening a pull request. Maintainers
use [RELEASING.md](RELEASING.md) for the version-sync checklist and
[deployment.md](deployment.md) for host-specific headers. Current release:
**v2.2.5** — see the [changelog](../../CHANGELOG.md#225--2026-12-21).

### Document map

| Document | Audience | Language | Covers |
|---|---|---|---|
| [README.md](../../README.md) | Users | ID | Overview, formats, quick install, policies. |
| [README-en.md](../../README-en.md) | Users | EN | The same overview in English. |
| [Features and technical details](FEATURES.md) | Users, contributors | EN | Full features, formats, media editors, and UI behavior. |
| [Troubleshooting](TROUBLESHOOTING.md) | Users, contributors | EN | Symptoms, causes, and safe actions. |
| [Security](security.md) | Everyone | EN | Verifying the no-upload claim. |
| [Deployment](deployment.md) | Hosts, maintainers | EN | Host headers, service worker caching. |
| [Testing](TESTING.md) | Contributors | EN | Test layers, commands, environment variables. |
| [Batch benchmark](BATCH-BENCH.md) | Contributors | EN | Batch scheduler benchmark method, results, and caveats. |
| [Release checklist](RELEASING.md) | Maintainers | EN | Version and cache sync, pre/post-release. |
| [Architecture](ARCHITECTURE.md) | Contributors | EN | Modules, pipelines, offline strategy. |
| [Limitations](LIMITATIONS.md) | Users, contributors | EN | Per-format limits and known losses. |
| [Style guide](STYLE-GUIDE.md) | Authors | EN | Markdown conventions for this repository. |
| [Launch notes](launch-notes.md) | Owner | EN | Draft repository description and announcements. |
| [Contributing](../../CONTRIBUTING.md) | Contributors | EN | Rules, scripts, adding a format. |
| [Changelog](../../CHANGELOG.md) | Everyone | ID | Release history. |
| [Security policy](../../SECURITY.md) | Reporters | EN | Private vulnerability reporting. |

### Conventions

- Both READMEs must keep the same heading sequence and the same set of
  `docs/*.md` links after the `docs/en/` and `docs/id/` prefixes are
  normalised; `tests/unit/readme-parity.test.js` enforces this.
- Documents in this folder are English-only; their Indonesian counterparts live
  in `docs/id/`. Each file links to the other language just under the title.
- Both language versions must keep the same section order, tables, and lists.
  See [STYLE-GUIDE.md](STYLE-GUIDE.md).
- Avoid hard-coded counts that go stale. Point to the defining file instead,
  such as `tests/e2e/run-all.mjs` or `tests/compat/jobs.mjs`.
- Keep the three provenance comment lines on documents and source files.
- Use relative links, and re-check anchors whenever a heading is renamed.

### Related

[Reporting a problem](TROUBLESHOOTING.md#reporting-a-problem) ·
[Issue templates](../../.github/ISSUE_TEMPLATE/) ·
[Changelog](../../CHANGELOG.md)

---
