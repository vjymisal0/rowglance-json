# Changelog

## 0.1.2

- Fix `Expected plain JSON records` for records that came from another JavaScript context. Inside Jest, this refused every nonempty list read with `await response.json()`. Dates, maps and class instances are still refused.
- Treat `null` options as the defaults instead of failing with an internal error.
- When an input file is not UTF-8, the command now says which file it is.
- Set `homepage` to https://rowglance-json.vijaymisal.tech.

## 0.1.1

- Add the npm `funding` field (GitHub Sponsors and Buy Me a Coffee).
- Set the npm `author` field to Vijay Misal (https://github.com/vjymisal0).
- Ship CHANGELOG.md in the package.
- Add CI and a tag-triggered release workflow that publishes to npm with provenance, creates the GitHub release and mirrors to GitHub Packages.

## 0.1.0

- Initial release: compare JSON snapshots by ID, ignore noisy fields such as timestamps, and review changed fields in a CLI, a JavaScript API or an offline HTML report.
