# Agent map

Read [CLAUDE.md](CLAUDE.md) first.

- [README.md](README.md): setup, configuration, license.
- [CONTRIBUTING.md](CONTRIBUTING.md): how to contribute and the contributor terms.
- [ISSUE_RULES.md](ISSUE_RULES.md): how to file issues; agents file them only when asked.
- [skills/datastudio-mcp/SKILL.md](skills/datastudio-mcp/SKILL.md): how agents use the MCP (installed by `scripts/install-skill.sh`).
- [docs/inventory/](docs/inventory/): what the editor can do and how the MCP covers it.
- [docs/health-check.md](docs/health-check.md): the live check of every tool on a sandbox report (`scripts/smoke.py`; in Claude Code `/datastudio-mcp-self-health-check`).
- `src/datastudio_mcp/`: implementation.
- `tests/`: offline behavior tests (`pytest`) and browser-contract tests of page scripts (`node --test tests/*.mjs`).
- `pyproject.toml`, `uv.lock`: exact dependencies and commands.
