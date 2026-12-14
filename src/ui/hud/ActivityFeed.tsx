import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ActivityEvent, ActivityType } from "../../data/types";
import { useOffice } from "../../store/office";
import { ago, useNow } from "../kit";

const ICON: Record<ActivityType, [string, string]> = {
  "task.assigned": ["▸", "#c9b6ff"],
  "task.started": ["●", "#29adff"],
  "task.created": ["+", "#c9b6ff"],
  "agent.needs-input": ["!", "#ff5c86"],
  "agent.answered": ["✓", "#6cf08a"],
  message: ["✉", "#ff77a8"],
  "pr.opened": ["⇡", "#ffec27"],
  "review.started": ["◎", "#ffc14d"],
  "review.passed": ["✓", "#6cf08a"],
  "review.changes": ["✗", "#ff5c86"],
  "pr.merged": ["⇢", "#6cf08a"],
  deploy: ["▲", "#3ee0d0"],
  session: ["◆", "#9aa6d1"],
  config: ["⚙", "#9aa6d1"],
};

const EMPTY: ActivityEvent[] = [];

export function ActivityFeed() {
  const activity = useOffice((s) => s.snap?.activity ?? EMPTY);
  const now = useNow(1000);
  const reduce = useReducedMotion();
  const items = activity.slice(0, 7);

  return (
    <section aria-label="Activity" className="panel-dark fixed bottom-4 left-4 z-10 h-[220px] w-[280px] overflow-hidden px-2.5 pb-1.5 pt-2">
      <div className="mb-1 flex items-center gap-2 text-[13px] text-muted">
        <i className="led" />
        Activity
      </div>
      <ul className="m-0 list-none p-0 text-[11px] leading-[17px]" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((e) => {
            const [icon, color] = ICON[e.type];
            return (
              <motion.li
                key={e.id}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25 }}
                className="flex gap-1.5 border-t border-[rgba(58,85,144,0.45)] py-[3px] first:border-t-0"
              >
                <span className="feed-icon w-3 shrink-0 text-center" style={{ color }}>
                  {icon}
                </span>
                <span className="min-w-0 flex-1 truncate" title={e.text}>
                  {e.text}
                </span>
                <time className="shrink-0 text-muted">{ago(e.at, now)}</time>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </section>
  );
}
