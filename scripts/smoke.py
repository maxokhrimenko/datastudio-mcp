#!/usr/bin/env python3
"""Read-only smoke: run every read-only tool of the working tree against a live report.

    uv run python scripts/smoke.py <report URL or UUID> [tool ...]

Only tools annotated readOnlyHint run; nothing is written. Their inputs come from the report
(its pages, components, first datasource and blend). A tool whose input the report lacks is
SKIP. FAIL means a tool error, a `changed` bundle contract, a read-only tool with no input
here, or a write tool that docs/health-check.md does not name. Exit code 1 on any FAIL.
Step 2 of docs/health-check.md.
"""

import asyncio
import json
import sys
import tempfile
from pathlib import Path

from fastmcp import Client

from datastudio_mcp.browser import BrowserConfig
from datastudio_mcp.server import create_server

PROTOCOL = Path(__file__).resolve().parent.parent / "docs" / "health-check.md"


def data(result):
    if result.structured_content is not None:
        return result.structured_content.get("result", result.structured_content)
    try:
        return json.loads(result.content[0].text)
    except (AttributeError, IndexError, ValueError):
        return None  # an image


async def discover(client, report):
    opened = data(await client.call_tool("report_open", {"report": report}))
    if opened.get("status") == "login_required":
        sys.exit("Sign in in the Chrome window that opened, then run the smoke again.")
    components = []
    for page in opened["pages"]:
        found = data(await client.call_tool("page_get", {"page_id": page["page_id"]}))
        components += [(page["page_id"], c)
                       for c in found["page"]["page"].get("componentConfig", [])]
    chart = next((pc for pc in components if "datasourceId" in json.dumps(pc[1])), None)
    image = next((pc for pc in components if pc[1].get("type") == "image-component"), None)
    first_page = opened["pages"][0]["page_id"] if opened["pages"] else None
    ctx = {"page": chart[0] if chart else first_page,
           "component": chart and chart[1]["componentId"],
           "image_page": image and image[0], "image": image and image[1]["componentId"],
           "datasource": None, "field": None, "blend": None}
    sources = data(await client.call_tool("datasources_list", {}))
    if sources:
        ctx["datasource"] = sources[0]["id"]
        source = data(await client.call_tool("datasource_get",
                                             {"datasource_id": ctx["datasource"]}))
        ctx["field"] = next((f["field"]["name"]
                             for f in source["draft"]["datasourceBlock"]["fields"]
                             if f.get("dataType") == 0 and not f.get("isDefault")), None)
    blends = data(await client.call_tool("blends_list", {}))["blends"]
    ctx["blend"] = blends[0]["id"] if blends else None
    return ctx


def plan(ctx, out):
    """Tool -> arguments; a None value means the report lacks that input (SKIP)."""
    page, component, ds, field = ctx["page"], ctx["component"], ctx["datasource"], ctx["field"]
    target = component and {"kind": "component", "page_id": page, "component_id": component}
    predicate = field and {"kind": "predicate", "field": {"name": field}, "condition": "EQ",
                           "string_values": ["smoke"]}
    return {
        "page_get": {"page_id": page},
        "page_screenshot": {"page_id": page},
        "page_filter_inheritance": {"page_id": page},
        "settings_describe_page": {"page_id": page},
        "settings_describe": {"target": target},
        "component_interaction_state": {"page_id": page, "component_id": component},
        "image_export": {"page_id": ctx["image_page"], "component_id": ctx["image"],
                         "path": str(out)},
        "report_pdf": {"path": str(out / "report.pdf")},
        "datasource_get": {"datasource_id": ds},
        "datasource_parameters_list": {"datasource_id": ds},
        "datasource_sharing_get": {"datasource_id": ds},
        "datasource_dependencies": {"datasource_id": ds},
        "formula_validate": {"datasource_id": ds, "expression": "1 + 1"},
        "formula_references": {"datasource_id": ds,
                               "expression": field and f"CONCAT(t0.{field}, 'x')"},
        "filter_validate": {"datasource_id": ds, "tree": predicate},
        "blend_get": {"blend_id": ctx["blend"]},
        "blend_validate": {"blend_id": ctx["blend"]},
        "operation_get": {"operation_id": None},  # needs a write: protocol step 3
    }


def verdict(name, result):
    """FAIL detail, or None. Beyond tool errors: checks that would otherwise pass silently."""
    if result.is_error:
        return " ".join(getattr(item, "text", "") for item in result.content)[:300]
    value = data(result)
    if name == "bundle_contracts":
        changed = [c for c in value["contracts"] if c["status"] == "changed"]
        return "; ".join(f"{c['contract']}: {c['detail'][:120]}" for c in changed) or None
    if name == "formula_references" and value.get("status") != "valid":
        return f"references not resolved: {json.dumps(value)[:200]}"
    if name == "datasource_dependencies" and value.get("diagnostics"):
        return f"diagnostics: {json.dumps(value['diagnostics'])[:200]}"
    return None


async def main(report, only):
    protocol = PROTOCOL.read_text()
    rows = []
    with tempfile.TemporaryDirectory() as tmp:
        async with Client(create_server(BrowserConfig.from_env())) as client:
            ctx = await discover(client, report)
            calls = plan(ctx, Path(tmp))
            for tool in sorted(await client.list_tools(), key=lambda t: t.name):
                if only and tool.name not in only:
                    continue
                if not (tool.annotations and tool.annotations.read_only_hint):
                    if f"`{tool.name}`" not in protocol:
                        rows.append((tool.name, "FAIL", "write tool missing from the protocol"))
                        print(f"{tool.name:30s} FAIL {rows[-1][2]}", flush=True)
                    continue
                args = calls.get(tool.name, {})
                missing = [key for key, value in args.items() if value is None]
                if tool.name not in calls and tool.input_schema.get("required"):
                    rows.append((tool.name, "FAIL", "no smoke input: add it to plan()"))
                elif missing:
                    rows.append((tool.name, "SKIP", "no " + ", ".join(missing)))
                else:
                    result = await client.call_tool(tool.name, args, raise_on_error=False)
                    detail = verdict(tool.name, result)
                    rows.append((tool.name, "FAIL" if detail else "ok", detail or ""))
                print(f"{rows[-1][0]:30s} {rows[-1][1]:4s} {rows[-1][2]}", flush=True)
    failed = [row for row in rows if row[1] == "FAIL"]
    print(f"\n{len(rows) - len(failed)} ok or skipped, {len(failed)} failed; "
          f"inputs: {json.dumps(ctx)}")
    return 1 if failed else 0


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    sys.exit(asyncio.run(main(sys.argv[1], set(sys.argv[2:]))))
