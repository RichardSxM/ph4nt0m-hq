# Contributing to PH4NT0M HQ

## Run it from source

Needs Node.js 20+ and pnpm 10 or newer (`corepack enable` gets you pnpm).

```bash
cd ph4nt0m-hq
pnpm install
pnpm dev                                   # the UI with fake data, no agents
HQ_REPO=~/developer/hq-test pnpm dev:hq    # the real HQ server + UI, with hot reload
```

`pnpm dev` is a demo with fake data: nothing runs and nothing leaves the browser. To test a change for real, use `pnpm dev:hq` or `pnpm hq` against a throwaway repo.

| Command | Does |
| --- | --- |
| `pnpm dev` | Demo UI with fake data at http://localhost:5173 |
| `pnpm dev:hq` | Real HQ server + UI with hot reload (`HQ_REPO=<path>`) |
| `pnpm hq` | Builds the UI, then runs HQ like a release (`--repo <path> --port 7420`) |
| `pnpm build` | Type-checks, builds the UI to `dist/` and the server to `dist-server/` |
| `pnpm typecheck` | Type-check only |
| `npm pack` | Builds the installable tarball |

Start HQ with `HQ_DEBUG=1` to log why a queued message is waiting.

## Where things are

```
src/
  data/      Types, the OfficeDataSource interface, fake (data/mock) and real (data/ws) data
  store/     Zustand stores; the only code that talks to the data source
  iso/       The three.js isometric office: room, phantoms, belt, pixel renderer, looks
  ui/        Top bar, team panel, activity, drawers, settings, setup checklist, welcome
server/      Local HQ server: setup checks, workspaces, sessions (tmux, or HQ-run on Windows), sbx, hooks, Team MCP, GitHub
bin/         The ph4nt0m-hq command
docs/        User guides
context/     JSM HQ's original plans, kept as history (old names, old 2D office)
```

## Docker Sandboxes versions

HQ calls the `sbx` CLI and reads its output. sbx 0.48 changed several outputs (for example `sbx ls --json` and `sbx mcp ls --json` now return a bare array), so read sbx output in a way that accepts both the old and the new format. HQ is tested on sbx 0.47 and 0.50.

## Adding a look

Add it to `LOOKS` and `LOOK_CHOICES` in `src/iso/looks.ts`, and give the panels matching colours under `:root[data-look="<id>"]` in `src/index.css`. Preview it with `pnpm dev` and `?look=<id>`.

## Updates from JSM HQ

The original repo is the `upstream` remote (fetch only). The 2D office was removed here, so expect conflicts in `src/office/` when merging.

## Releasing

`package.json` is marked `private`, so `npm publish` refuses to run. To hand a build to someone, send them the tarball from `npm pack`.
