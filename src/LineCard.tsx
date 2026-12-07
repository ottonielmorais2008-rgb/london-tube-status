import { LINE_COLOURS, statusLevel } from "./lib/lines";
import type { LineStatus, TubeLine } from "./lib/types";

const ICONS: Record<ReturnType<typeof statusLevel>, string> = {
  good: "✓",
  minor: "!",
  major: "▲",
  closed: "✕",
  info: "i",
};

function StatusBadge({ status }: { status: LineStatus }) {
  const level = statusLevel(status);
  return (
    <span className={`badge badge-${level}`}>
      <span className="badge-icon" aria-hidden="true">
        {ICONS[level]}
      </span>
      {status.description}
    </span>
  );
}

export function LineCard({ line }: { line: TubeLine }) {
  const colour = LINE_COLOURS[line.id] ?? "#6b7280";
  const headingId = `line-${line.id}`;
  const statuses = line.statuses;
  return (
    <li className="line-card" aria-labelledby={headingId}>
      <span className="line-stripe" style={{ background: colour }} aria-hidden="true" />
      <div className="line-body">
        <div className="line-head">
          <h3 id={headingId} className="line-name">
            {line.name}
          </h3>
          <div className="badges">
            {statuses.length === 0 ? (
              <span className="badge badge-info">
                <span className="badge-icon" aria-hidden="true">
                  i
                </span>
                No status reported
              </span>
            ) : (
              statuses.map((status, i) => <StatusBadge key={`${status.severity}-${i}`} status={status} />)
            )}
          </div>
        </div>
        {statuses.some((s) => s.reason) ? (
          <div className="reasons">
            <p className="reasons-label">Reason</p>
            {statuses
              .filter((s) => s.reason)
              .map((s, i) => (
                <p key={i} className="reason">
                  {s.reason}
                </p>
              ))}
          </div>
        ) : null}
      </div>
    </li>
  );
}
