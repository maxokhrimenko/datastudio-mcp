# Changelog

## 0.6.18 - 2026-12-18

- New [health check](docs/health-check.md): a repeatable live check of every tool on a
  sandbox report, to find what Google's editor changes broke before anyone reports it. Any
  agent can follow it, and it restores every change it makes. `scripts/smoke.py` runs every
  read-only tool against a report and exits 1 on failure. In Claude Code,
  `/datastudio-mcp-self-health-check` runs the whole check and diagnoses failures.
- Pages made by `pages_create` no longer carry a field the editor drops on load. Undoing a
  `components_create` on such a page failed with `VERSION_CONFLICT`, and a
  `components_create` right after `pages_create` could fail with `EDITOR_DIRTY`.
- `control_checkbox_set` and `component_interaction_state` open the control's page first; a
  checkbox on a page the tab did not show was reported unavailable.
- `settings_set` explains how to switch a scorecard to Dimension (clear its metrics first);
  Google rejects a scorecard with both.
- The agent skill names `NATIVE_CONTRACT_FAILED` among editor-change errors, and no longer
  points to a missing `docs/coverage.md`.

## 0.6.17 - 2026-12-18

Google now ships the Datastudio editor as ES6+ Closure output (class methods, template
literals, spread calls, minified property names), and several tools stopped working.

- Native contract matchers updated for the new bundle (contributed in #12): `schema.field`,
  `joinTypeSelector`, `blendOutputSchemaBuilder`, `propertyRuleCombiner` / `rule.shape`,
  `vizRegistrationLoader`, `vizRegistry`, `defaultTheme`, and the formula request, now
  built by `formulaDatasetSpec` + `formulaFieldBuilder`.
- `formula_references` and `datasource_dependencies` work again: the formula parser is
  found through the calculated-fields panel's component dependencies (the editor is no
  longer exported), and formula trees are walked by their `children` list.
- `filter_conditions_list` works again (the catalog's data-type list has a minified key).
- `blend_join_types` works again: join codes are read from the selector enum's reverse
  entries. `bundle_contracts` reports it as `blend.joinTypes`, and the filter catalog as
  `filter.conditions`.
- `blend_create`, `blend_validate` and other blend writes work again: the blend serializer
  is found by what it returns, and method aliases with the same body count once.
- `settings_set` on a scorecard can switch its Primary field to Dimension and set the
  dimension in one call again: panel-only choices are recognised by the new bundle's
  empty arrow `writeToConfig`. Before, the dependent input was `PROPERTY_DISABLED`.
- `formula_validate` reports the real cause when the request builder cannot be resolved
  (`NATIVE_CONTRACT_FAILED` with the contract name) instead of
  `FORMULA_BUILDER_CONTRACT_CHANGED`.
- Matchers for the previous (ES5) bundle are removed; Google serves only the new one.

## 0.6.16 - 2026-12-04

- `page_screenshot` captures pages hidden from viewers, including pages in hidden
  sections. View never shows them (it opens the first visible page), so they are rendered
  in the editor, as Manage pages opens them, without the editor's layout grid; nothing is
  changed and the next tool returns the tab to View. Before, they were refused with
  `PAGE_NOT_SHOWN`; now only IDs that are not pages of the report are.
- New `pages_hidden_set`: hide pages or navigation sections from viewers, or show them
  again, by ID (the Manage pages "Hide page" action). Preview first; verified,
  journalled and reversible with `operation_restore`.

## 0.6.15 - 2026-11-25

- `report_open` and every report tool notice when the MCP's Chrome profile has no Google
  session. A report shared with anyone opens signed out instead of redirecting to
  sign-in; before, tools failed with `SESSION_CONTEXT_MISSING`. Now any report tool
  answers `AUTH_REQUIRED`, and `report_open` opens a window directly on Google sign-in
  (returning to the report) and answers `login_required`.

## 0.6.14 - 2026-11-24

- The operation journal keeps entries for 30 days: each journalled write deletes older
  ones, so `operation_get` and `operation_restore` reach back 30 days. This keeps
  BigQuery project, dataset and table details within the 30-day limit of Google Cloud's
  terms for AI access tools.

## 0.6.13 - 2026-11-19

- `datasource_create_bigquery` with `attach_to_report=false` creates a reusable datasource
  again. It is created in the account's own Data Studio project, as Create > Data source
  does; before, the request had no project and Google answered HTTP 400.

## 0.6.12 - 2026-11-19

- New `datasource_connection_set`: point a BigQuery datasource at another table or a
  custom query, or back, as the editor's Edit connection does. The dry run reads the new
  columns (validating access and SQL) and lists the connection from/to, added, missing and
  retyped columns; fields keep their labels, types and descriptions; calculated fields
  and parameters stay; removing a column a formula or the report uses is blocked unless
  `allow_in_use`. Journalled, read back, reversible with `operation_restore`.
- Datasource writes no longer report `verification_failed` when the server only fills in
  derived BigQuery connector keys (`processingLocation`, empty parameter lists).

## 0.6.11 - 2026-11-19

- `datasource_sharing_set` answers `SHARING_RATE_LIMITED` when Google's reCAPTCHA refuses
  an automated share: nothing changed, retrying soon makes it worse, and the message links
  the source's Share dialog for a person. A refused share is journalled as `rejected` and
  names anyone an earlier pass already added.
- `datasource_sharing_get` lists domains that reach a source through its link under
  `link_sharing_domains` instead of as members with a raw role, and marks a deleted or
  recreated account with `former_account_uid` instead of an email ending in `?uid=...`.
  Such an address can be shared again.

## 0.6.10 - 2026-11-18

- Fingerprint tokens are domain-separated from plain content hashes. A fingerprint read
  before upgrading answers `VERSION_CONFLICT` once; read the entity again.

## 0.6.9 - 2026-11-17

- Documentation: the README and the skill say plainly which connectors the MCP works
  with. It creates datasources from BigQuery only; datasources of any other connector
  (Sheets, GA, Ads, CSV, …) are created in the Datastudio UI, after which every tool works
  with them.

## 0.6.8 - 2026-11-17

- Writes return the page fingerprint as it stands after the editor reload. Creating
  components on a new page let the editor finish a page migration after the read-back, so
  the next write with the returned fingerprint failed with `VERSION_CONFLICT`.
- `components_create` joins the points of a line or area chart over dates (missing data:
  linear interpolation); with the default "line to zero" a monthly series dropped to zero
  on every day between months.

## 0.6.7 - 2026-11-17

- `page_screenshot` captures visible pages of older reports whose URL shows another page
  token than the page ID (`/page/SEHDG` for `89400174`); before, it answered
  `PAGE_NOT_SHOWN`. Hidden pages, pages in hidden sections and unknown IDs are still refused.
- Aggregations take names as well as codes everywhere (`SUM`, `AVG`, `COUNT`,
  `COUNT_DISTINCT`, `MIN`, `MAX`, `MEDIAN`, `VARIANCE`, `STDDEV`, `AUTO`, `NONE`), each
  confirmed on known data; an unknown name or a code outside 0-14 is refused before
  anything is sent. Before, a mistyped code silently counted rows instead of distinct values.
- `settings_set` / `settings_set_batch` answer `UNKNOWN_PROPERTY` with the panel's similar
  keys for a key the panel does not have (`sortConcept` on a table: `sortConcept1`, ...);
  before, the error read `PROPERTY_NOT_WRITABLE`.
- `settings_set_batch` reports every component's changes under `steps`; before, the
  result showed only the last component's.

## 0.6.6 - 2026-11-17

- `datasource_sharing_get` / `_set` on an embedded datasource answer `EMBEDDED_DATASOURCE`
  (it shares with its report) instead of a misleading `AUTH_REQUIRED`.
- `components_create` sorts a chart whose first dimension is a date (day, month, week,
  timestamp) by that date, oldest first, as the editor does; before, months came out in
  order of the metric.

## 0.6.5 - 2026-11-17

First public release of MCP for Google Datastudio by Max Omen.

- 109 tools covering the Datastudio editor: reports, pages and navigation, components of
  every type and preset, every property-panel setting, filters and controls, blends,
  datasource fields, parameters, credentials and sharing, BigQuery datasources, themes,
  publishing and revision history, audits and screenshots.
- Every write: dry run by default, fingerprint conflict check, durable journal with the
  before-state, read-back; `operation_restore` undoes most writes.
- A dedicated headless Chrome profile keeps the Google sign-in; Chrome closes after 10
  idle minutes (`DATASTUDIO_IDLE_CLOSE_S`) and relaunches on the next call.
- `datasource_credentials_set` takes its default account from
  `DATASTUDIO_SERVICE_ACCOUNT_TEMPLATE` (e.g. `datastudio-viewer@{project}.iam.gserviceaccount.com`);
  without it, pass `service_account`.
- Licensed under the PolyForm Noncommercial License 1.0.0.
- Contributions welcome through pull requests under the contributor terms in
  `CONTRIBUTING.md`.
