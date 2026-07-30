# AGENTS.md

## Cursor Cloud specific instructions

OpenScience is a desktop scientific AI workbench with three parts: a Tauri/Rust shell (`src-tauri/`, macOS-only build), a Python FastAPI sidecar (`sidecar/`), and a React+Vite UI (`src/`). On Linux cloud VMs the native Tauri app cannot be built/run; use the web dev path (sidecar + Vite) instead. Standard dev/lint/test/build commands live in `CONTRIBUTING.md` and `package.json` scripts — refer to those rather than duplicating.

Non-obvious caveats:

- `uv` (Python package manager) is installed to `~/.local/bin` by the update script. Ensure `~/.local/bin` is on `PATH` before running any `uv`/`pnpm sidecar`/`pnpm dev:all` command (the sidecar is launched via `uv run`).
- This environment uses a supply-chain-hardened pnpm that blocks package build scripts unless explicitly allowed. `pnpm-workspace.yaml` sets `onlyBuiltDependencies` and `allowBuilds` for `esbuild` and `@scarf/scarf`; `esbuild`'s build must run or Vite/Vitest break. If you add deps with install scripts, add them there too.
- `pnpm dev:all` starts the sidecar but then aborts with "UI did not become ready" because its health check probes `http://127.0.0.1:1420` while Vite binds only to `localhost`/IPv6 `::1`. Prefer running the two pieces separately: `pnpm sidecar` (port 7100) and `pnpm dev` (port 1420). Open the UI at `http://localhost:1420`, not `http://127.0.0.1:1420`.
- Sidecar health: `curl http://127.0.0.1:7100/health` → `{"ok":true,"tools":25}`.
- Chat/agent flows need an OpenAI-compatible LLM endpoint configured in the UI Settings; the UI/sidecar boot without one. For end-to-end testing with no real API key, run the bundled mock: `cd sidecar && uv run python mock_openai.py 7120`, then set Settings base URL to `http://127.0.0.1:7120/v1` (any model/key). The mock drives a `pdb.fetch(1CRN)` tool call that renders a 3D protein structure.
- The scientific tools call free public APIs (RCSB PDB, UniProt, NCBI, etc.) and require outbound internet; they fail gracefully offline. App state/config is stored on disk under `~/.openscience/`.
