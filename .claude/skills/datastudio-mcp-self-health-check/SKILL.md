---
name: datastudio-mcp-self-health-check
description: Run the full live health check of this MCP (docs/health-check.md) on a sandbox Datastudio report to find tools that Google's editor changes broke, diagnose each failure, and optionally fix it. Use when the user invokes /datastudio-mcp-self-health-check [report URL] [datasource URL ...] [fix], or asks whether the MCP still works / what broke.
---

# Self health check

Follow [docs/health-check.md](../../../docs/health-check.md). This skill only splits the work.

1. **Inputs**: the arguments; else the "Health check" section of `CLAUDE.local.md`; else ask
   once.
2. **One `general-purpose` subagent** (foreground) runs the whole protocol with the
   session's `datastudio` MCP tools. Its brief:
   - the protocol path, the report and the datasources;
   - "Run every step, in order: setup, `scripts/smoke.py` from the repo root, write round
     trips, teardown. Return the step 4 report table, and the smoke output verbatim."
   - "Do not change code, commit, or publish the report."
3. **Diagnose** each failure yourself, per "Fixing what broke":
   - read the cause and the contract named in it;
   - look at the live editor if needed, through the MCP's Chrome (read-only CDP; never
     navigate the report tab);
   - name the changed bundle shape and the smallest fix.
4. **Report**: failures first (tool, error, root cause, fix), then what was skipped and why,
   then whether the report is back at its baseline.
5. **Fix** only if the arguments say `fix` or the user asks, per "Fixing what broke". Rerun
   `scripts/smoke.py` and the failing round trips against the clone. Release only when the
   user asks, per `CLAUDE.md` › Releases.
