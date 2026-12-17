# Health check: every tool against a live report

Google changes the Datastudio editor bundle without notice, and tools break silently. This
protocol finds what broke before anyone reports it. Any coding agent can follow it from a
clone of this repo (`uv sync --frozen`, commands run from the repo root). It restores every
change it makes.

## Inputs

The person provides these two things. Names and content do not matter.

- **A sandbox report** (URL or UUID) that they own and can edit. Never a production report:
  the check writes to it. Use manual publishing (`report_publishing_mode`), so viewers never
  see the round trips.
- **Test datasources.** One BigQuery datasource with a text dimension, a number metric and a
  date field, attached to the report or given by URL. A second one is optional, for blend
  joins; the same datasource works too.
- **Optional: a second report** to copy from, for `pages_import` and `report_theme_copy`.
  Without it, both are `SKIP`.

If no datasource is attached or given, ask for one; never guess. Keep the sandbox URL out of
the repository: it goes into the command, or into `CLAUDE.local.md` / `AGENTS.local.md`
(git-ignored).

What gets tested is the code that runs the tools. `scripts/smoke.py` runs the working tree,
and the agent's `datastudio` MCP tools run the installed release, so on a clean checkout of
`main` both test the same code. To verify a fix before releasing it, point the agent's MCP at the clone (`uv run --directory <clone>
datastudio-mcp`) and restart it, or call the tools in-process from the clone
(`fastmcp.Client(create_server(BrowserConfig.from_env()))`, as `scripts/smoke.py` does).

## 1. Setup

1. `report_open`, then record the baseline:
   - `structure_fingerprint` and every page fingerprint;
   - `blends_list.report_content_fingerprint`;
   - `report_publishing`;
   - `datasource_get.fingerprint` of each test datasource;
   - the latest `revisions_list` revision. This is the fallback: `revision_restore` to it
     if teardown cannot reach the baseline.
2. Create what the report lacks, with the MCP itself, and record every `operation_id`:
   - a scratch page (`pages_create`);
   - on it, charts bound to the test datasource: a bar chart, a table and a scorecard
     (`kpi-metric`);
   - controls: a date range control, a dimension filter control, and a checkbox
     (`dimension-filter` with preset `control-checkbox`, bound to a boolean field; create a
     calculated field such as `<text field> = "x"` if the datasource has none). The MCP
     cannot bind a control to a parameter, so `control_parameter_set` runs only on a
     parameter control the report already has, else it is `SKIP`;
   - a second scratch page, as the target of `components_copy_to_page`;
   - a report variable (`report_variables_write`), for `visibility_set`;
   - an image (`image_upload_set`);
   - a filter resource (`filters_create`);
   - a blend of the test datasource with itself (`blend_create`).

   If the given datasource is not attached, attach it with `datasource_add_to_report`. If it
   is attached, call `datasource_add_to_report` once anyway: it must leave
   `report_content_get`'s fingerprint unchanged. These creates count as round trips of their
   families in step 3.

## 2. Read sweep

```bash
uv run python scripts/smoke.py <report URL or UUID>
```

This runs every read-only tool, with inputs taken from the report. It exits 1 on any
failure, and also fails when a write tool is missing from this document. Run it after setup,
so it finds a blend and an image. `operation_get` needs an operation: call it in step 3.

Read the results this way:
- A `changed` entry in `bundle_contracts` names the bundle capability that drifted.
- `not_testable` means the report has no object of that kind.
- `SKIP` names the missing input.

## 3. Write round trips

Work one family at a time: writes to the same report conflict on fingerprints. For each
write:

1. Read the fingerprint the tool needs. Page tools take `page_get`'s; pages and navigation
   `report_inspect`'s; report resources `report_content_get`'s; datasource writes
   `datasource_get`'s, except `datasource_sharing_set` (`datasource_sharing_get`); controls
   `component_interaction_state`'s; `report_variables_write` and `community_viz_register`
   their own list tool's.
2. Call it with `dry_run: true`. Expect `planned`.
3. Call it with `dry_run: false`. Expect `verified`.
4. Read the result back with the family's read tool.

Chain a family's writes on its scratch objects. Record every `operation_id` in each result,
also those under `steps` (`components_scope` returns one per page). Then undo them, newest
first, with `operation_restore`:

1. `operation_restore(id, dry_run: true)`. Expect `planned`.
2. `operation_restore(id, dry_run: false)`. Expect `verified`.

A create's restore removes what it created. Never use a delete tool as the undo: delete is
tested on its own scratch object and restored like any other write.

`NOT_RESTORABLE` is expected for renames and attach/detach. Its message names the undo tool
(e.g. `report_rename` back to the old name): use it at once, before the next restore, since
every older operation of that object conflicts until it is back. Anything else is a finding:
- an error code;
- `unchanged` where a change was expected (it is expected for
  `datasource_refresh_fields` on an unchanged schema);
- a restore that is not `verified`.

Record the code, the arguments and the read-back. A write that times out is
`outcome_unknown`: read before anything else, and never retry it blindly.

| Family | Tools | Round trip |
|---|---|---|
| Pages | `pages_create`, `page_duplicate`, `pages_delete`, `pages_hidden_set`, `page_insert_space`, `navigation_patch` | duplicate the scratch page, hide and show it, delete the copy |
| Components | `components_create`, `components_duplicate`, `components_copy_to_page`, `components_delete`, `components_geometry`, `components_arrange`, `components_layers`, `components_patch`, `components_switch_type`, `visibility_set` | move the bar chart, switch it to a table, duplicate it, delete the copy, copy the table to the second scratch page, show it by the scratch variable |
| Fields and filters on charts | `components_fields`, `components_filters`, `components_scope`, `dimension_value_colors_set` | add a dimension, attach the scratch filter |
| Groups | `groups_create`, `groups_move`, `groups_filters`, `groups_ungroup` | group two charts, move the group, ungroup |
| Settings | `settings_set`, `settings_set_batch` | flip a boolean that `settings_describe` shows `writable` and `enabled`; on the scorecard, in one call: `metrics` → `[]`, `conceptMode` → Dimension, `dimensions` → a text field |
| Report and page filters | `report_filters`, `page_filters`, `filters_create`, `filters_rename`, `filters_update_conditions`, `filters_delete`, `filter_validate` | rename the scratch filter, change its condition, attach it to the scratch page |
| Blends | `blend_create`, `blends_rename`, `blends_joins`, `blends_input_filters`, `blends_inputs_rename`, `blends_delete`, `blend_validate` | rename the scratch blend, change its join type, validate it |
| Datasource fields | `datasource_calculated_fields_create`, `datasource_calculated_fields_edit`, `datasource_calculated_fields_delete`, `datasource_fields_rename`, `datasource_fields_edit_metadata`, `datasource_parameters_upsert`, `datasource_parameters_delete`, `field_overrides_write`, `datasource_rename`, `datasource_settings_set`, `datasource_refresh_fields` | on the test datasource only (`allow_shared_source` if it is reusable, plus `allow_unscanned_shared_consumers` for the deletes): create a calculated field, edit it, delete it; a parameter likewise |
| Report | `report_rename`, `report_patch`, `report_variables_write`, `report_theme_copy`, `theme_from_image`, `community_viz_register`, `image_upload_set` | rename and rename back; generate a theme from the scratch image and apply it; register and unregister a community viz |
| Controls (last) | `control_date_range_set`, `control_filter_set`, `control_checkbox_set`, `control_parameter_set`, `control_reset` | set each control, read `component_interaction_state`, then `control_reset`. Runtime state ends at the next reload, so run these after every other family. |

**Dry run only.** Applying these would touch other people, other assets or the published
report:
- `report_publish`, `report_publishing_mode`, `revision_restore`;
- `datasource_sharing_set` (an example.com address), `datasource_credentials_set` (an example
  service account), `datasource_connection_set` (the same table);
- `datasource_create_bigquery`;
- `pages_import`, `report_theme_copy`: from the second report;
- `datasources_remove_from_report`: expect `DATASOURCE_IN_USE` while charts use the source.
  It is applied only in teardown, to detach a datasource that setup attached.

**Not run:** `revision_name_current`. It has no dry run and writes a permanent history
entry.

## 4. Teardown and report

1. Undo every setup `operation_id`, newest first. Detach a datasource that setup attached.
2. Repeat the step 1 baseline reads and compare them with the baseline. Fingerprints must be
   equal; revision numbers only grow. If one differs, diff `report_content_get` or
   `datasource_get` to find the leftover, and remove it with the family's tools (a setup
   create that cannot be restored: `components_delete`, then `pages_delete`). As a last
   resort, `revision_restore` to the recorded revision.
3. Report a table of tool → `ok` / `FAIL` / `SKIP` with the reason. For each failure, give
   the error code, the contract involved, the step and the arguments. End by saying whether
   the report is back at the baseline.

## Fixing what broke

Most failures are bundle drift: `NATIVE_CONTRACT_FAILED` (its cause names the contract) or
`*_CONTRACT_CHANGED`. Find the new shape in the live editor and update that capability in
`src/datastudio_mcp/bundle.py`, matched by behaviour, never by a minified name (`CLAUDE.md`).

If no contract is `changed`, grep the failing module for `R.candidates('<name>')` or `R.` to
find the capability. Update the browser-contract fakes in `tests/*.mjs` to the new shape.
Then rerun `scripts/smoke.py` and the failing round trips against the clone, and release
per `CLAUDE.md`.
