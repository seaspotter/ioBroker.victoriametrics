The newest change log is in README.md
## 0.6.0 (2026-11-05)
* (SeaSpotter) New: optional self-hosted VictoriaMetrics in Docker, managed by the adapter like in the InfluxDB and SQL adapters (retention period configurable, default `100y`); Admin >= 7.7.2 required (feature request #26)
* (SeaSpotter) Set `common.nogit` in `io-package.json`: the compiled `build/` directory is not committed, so the adapter is installable from npm only (flagged by the repository checker, E5019)

## 0.5.0 (2026-11-04)
* (SeaSpotter) Rewrote the adapter in TypeScript (sources in `src/`, compiled to `build/`); no functional changes

## 0.4.5 (2026-10-02)
* (SeaSpotter) Translated one remaining German error string in `getHistory`'s invalid-id response (`lib/history.js`) that the review's log/sendTo/errors.push sweep had missed - it's returned to the caller via `sendTo`, same category as the `dataManagement.js` fix in 0.4.4
* (SeaSpotter) Added full i18n names for the `info` channel and the `adminTab` (flagged by the official repo review's object-structure check)

## 0.4.4 (2026-09-11)
* (SeaSpotter) Addressed maintainer review findings: translated all remaining German log/error messages to English, fixed the `cache` object's German-only name to a full i18n object, replaced the German `"zeitreihe"` keyword with `"timeseries"`, added code-level validation for `writeInterval`/`requestTimeout` against Node.js' timer maximum
* (SeaSpotter) CI: added Node.js 26.x to the test matrix; upgraded `@iobroker/testing` to 6.2.1

## 0.4.3 (2026-08-29)
* (SeaSpotter) Completed `info.retention`'s `common.name` translations to all 11 languages (flagged by the official repo review's object-structure check)

## 0.4.2 (2026-08-28)
* (SeaSpotter) Fixed official ioBroker repo-checker findings: moved `encryptedNative`/`protectedNative` to the top level of `io-package.json` (were incorrectly nested under `common`), removed `common.docs` (redundant with the English README), fixed `info.retention`'s role, bumped `engines.node`/admin dependency minimums, added full responsive breakpoints to all admin config fields
* (SeaSpotter) Added `CHANGELOG_OLD.md`, `.github/dependabot.yml`, and dependabot auto-merge workflow
* (SeaSpotter) Releases now auto-publish to npm via trusted publishing (OIDC) and auto-create the GitHub release when a version tag is pushed

## 0.4.1 (2026-08-28)
* (SeaSpotter) README is now the canonical English documentation (required for official repo submission); full German documentation moved to `docs/de/victoriametrics.md`
* (SeaSpotter) GitHub repository renamed to `ioBroker.victoriametrics` (capital B) to match convention
* (SeaSpotter) Adapter-checker compliance fixes: trimmed unpublished versions from `common.news`, removed deprecated `common.title`, corrected `keywords`/`common.keywords` per-file rules

## 0.4.0 (2026-08-28)
* (SeaSpotter) Fix: the VMUI sidebar link threw a `URIError` on click (`%native_protocol%` wasn't substituted) – correct placeholder syntax per Admin's own source is `%protocol%`/`%host%`/`%port%` without the `native_` prefix
* (SeaSpotter) Server-side PromQL pushdown for `getHistory` on the average/min/max/total/count aggregation methods (`avg_over_time` etc.) instead of raw-data export + JS aggregation
* (SeaSpotter) `getHistory` with `id: '*'`: latest raw values across all currently enabled datapoints
* (SeaSpotter) New per-datapoint/default filters `changesOnly` (log changes only) and `changesRelogInterval` (periodic relog of unchanged values)
* (SeaSpotter) Retention now also exposed as its own `info.retention` datapoint and in the "Test connection" success alert, not just the log
* (SeaSpotter) New original adapter icon

## 0.3.0 (2026-08-28)
* (SeaSpotter) VMUI sidebar link in the Admin sidebar (`common.adminTab`, similar to Node-RED/Zigbee2MQTT)
* (SeaSpotter) Instance-wide defaults for all history filters (round/changesMinDelta/debounceTime/blockTime/ignoreBelow-/AboveNumber/ignoreZero) – a datapoint's own value still overrides the default
* (SeaSpotter) Retention is now logged read-only on start (`/flags` endpoint)
* (SeaSpotter) New message commands `storeState` (bulk import/migration), `deleteAll` (delete a datapoint's history) and `features` (capability discovery)
* (SeaSpotter) Added `round`, `changesMinDelta`, `debounceTime`, `blockTime`, `ignoreBelowNumber`/`ignoreAboveNumber`, `ignoreZero` as per-datapoint filters

## 0.2.0 (2026-08-28)
* (SeaSpotter) `getHistory()` read path via the shared `@iobroker/aggregate` library

## 0.1.0 (2026-08-28)
* (SeaSpotter) Write path to VictoriaMetrics (native JSON-lines import API), connection test, buffer/retry, History tab integration
