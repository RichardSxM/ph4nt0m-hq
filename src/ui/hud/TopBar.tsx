import type { SimSpeed } from "../../data/source";
import { officeActions, selectAttention, useOffice } from "../../store/office";
import { ui, useUi } from "../../store/ui";

const SPEEDS: SimSpeed[] = [1, 2, 4];

/** The PH4NT0M mark: a pixel phantom with a lit face. */
function Logo() {
  return (
    <svg className="h-[28px] w-[28px] shrink-0" viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden>
      <path d="M4 0h4v1h2v2h1v8h-1v1H9v-1H8v-1H7v1H5v-1H4v1H3v1H2v-1H1V3h1V1h2z" fill="#ffc53d" />
      <path d="M3 4h2v3H3zM7 4h2v3H7z" fill="#0a1230" />
      <path d="M4 4h1v1H4zM8 4h1v1H8z" fill="#ffffff" />
    </svg>
  );
}

export function TopBar() {
  const snap = useOffice((s) => s.snap);
  const speed = useOffice((s) => s.speed);
  const hasDev = useOffice((s) => s.presets !== null);
  const planBoardId = useUi((s) => s.planBoardId);
  const drawerKind = useUi((s) => s.drawer?.kind ?? null);
  // Top-bar buttons toggle their drawer, so a second click closes it.
  const toggle = (kind: "actions" | "boards" | "prs" | "terminal", open: () => void) => (drawerKind === kind ? ui.closeDrawer() : open());
  const attention = selectAttention(snap).total;
  const debugOpen = useUi((s) => s.debugOpen);
  const live = useOffice((s) => s.live);
  if (!snap) return null;
  const setupIssues = snap.setup.checks.filter((c) => c.status !== "ok").length;
  const stopped = snap.agents.filter((a) => a.session.state === "stopped" || a.session.state === "failed");

  // Live: count real running sessions. Mock: every agent counts as running.
  const runningIds = new Set(snap.agents.filter((a) => a.session.state === "running").map((a) => a.agentId));
  const sandboxes = snap.config.team.filter((a) => a.mode === "sandbox" && runningIds.has(a.id)).length;
  const local = snap.config.team.filter((a) => a.mode === "local" && runningIds.has(a.id)).length;
  const boards = [...snap.boards].sort((a, b) => a.order - b.order);
  const openPrs = snap.pullRequests.filter((p) => !p.merged && !p.closed).length;

  return (
    <header className="panel fixed left-4 right-4 top-[10px] z-10 flex h-[50px] items-center gap-3 px-3 xl:gap-4">
      <div className="flex shrink-0 items-center gap-2.5 2xl:min-w-0 2xl:shrink">
        <Logo />
        <b className="shrink-0 whitespace-nowrap text-[20px]">PH4NT0M HQ</b>
        {!live && (
          <span className="chip shrink-0 text-[12px]" style={{ ["--c" as string]: "#ffc53d" }} title="Running on mock data. Start the real HQ with `pnpm dev:hq`.">
            Demo
          </span>
        )}
        <span className="hidden truncate text-[13px] text-muted 2xl:inline">
          — <em className="font-semibold not-italic text-ink">{snap.config.project.name}</em>{" "}
          <span className="font-term text-[12px]">{snap.config.project.repo}</span>
        </span>
      </div>
      <div className="flex-1" />

      {/* Below 1280px the view controls step aside so the actions stay reachable; zoom keeps wheel and +/-. */}
      <label className="hidden items-center gap-2 text-[12px] xl:flex">
        <select
          className="field w-[132px] py-0 text-[12px]"
          value={planBoardId ?? ""}
          onChange={(e) => ui.showBoardOnWall(e.target.value || null)}
          aria-label="Board shown on the plan wall"
        >
          <option value="">Active board</option>
          {boards.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} · {b.status}
            </option>
          ))}
        </select>
      </label>

      {hasDev && (
        <div className="hidden items-center gap-1.5 xl:flex" role="group" aria-label="Simulation speed">
          {SPEEDS.map((s) => (
            <button key={s} className="btn px-2 text-[12px]" aria-pressed={speed === s} onClick={() => officeActions.setSpeed(s)}>
              {s}x
            </button>
          ))}
        </div>
      )}

      <div className="hidden gap-1.5 lg:flex">
        <button className="btn w-8 px-0 text-[18px] leading-none" aria-label="Zoom out" onClick={() => ui.zoom(-1)}>
          −
        </button>
        <button className="btn w-8 px-0 text-[18px] leading-none" aria-label="Zoom in" onClick={() => ui.zoom(1)}>
          +
        </button>
      </div>

      <div
        className="hidden items-center gap-2 whitespace-nowrap rounded border border-line bg-navy px-2.5 py-1 text-[12px] text-snow lg:flex"
        title="Each agent runs in its own isolated Docker Sandbox (microVM)"
      >
        <span>
          Sandbox · <b>{sandboxes}</b> running{local ? ` · ${local} local` : ""}
        </span>
        <i className="led" style={runningIds.size ? undefined : { background: "#83769c", animation: "none" }} />
      </div>

      {live && stopped.length > 0 && (
        <button className="btn text-[12px]" onClick={() => stopped.forEach((a) => officeActions.startAgent(a.agentId))}>
          Start {stopped.length === snap.agents.length ? "team" : `${stopped.length} stopped`}
        </button>
      )}
      {live && (
        <button className="btn text-[12px]" onClick={() => ui.openSetup()} title="Setup checklist">
          Setup{setupIssues ? ` · ${setupIssues}` : " ✓"}
        </button>
      )}
      <div className="flex gap-1.5">
        <button
          className={`btn text-[12px] ${attention ? "bg-yellow" : ""}`}
          aria-pressed={drawerKind === "actions"}
          onClick={() => toggle("actions", ui.openActions)}
          title="Everything waiting on you"
        >
          Action items{attention ? ` · ${attention}` : ""}
        </button>
        <button className="btn text-[12px]" aria-pressed={drawerKind === "boards"} onClick={() => toggle("boards", () => ui.openBoards(planBoardId ?? undefined))}>
          Boards
        </button>
        <button className="btn whitespace-nowrap text-[12px]" aria-pressed={drawerKind === "prs"} onClick={() => toggle("prs", ui.openPrs)}>
          PRs{openPrs ? ` · ${openPrs}` : ""}
        </button>
        <button
          className="btn text-[12px]"
          aria-pressed={drawerKind === "terminal"}
          onClick={() => toggle("terminal", ui.openTerminal)}
          title="Your own shell on this machine: the repo, an agent's folder or any folder"
        >
          Terminal
        </button>
      </div>
      <button className="btn text-[12px]" onClick={() => ui.openSettings("team")}>
        Settings
      </button>
      <button className="btn hidden text-[12px] xl:block" aria-pressed={debugOpen} onClick={() => ui.toggleDebug()} title="Debug panel (D)">
        Debug
      </button>
    </header>
  );
}
