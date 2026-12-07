import { useCallback, useEffect, useId, useRef, useState } from "react";
import { LineCard } from "./LineCard";
import { countDisrupted, filterLines, formatTime, summaryMessage } from "./lib/lines";
import { fetchTubeStatus } from "./lib/tfl";
import { StatusFetchError, type TubeLine } from "./lib/types";

export const AUTO_REFRESH_MS = 60_000;
const SOURCE_URL = "https://github.com/ottonielmorais2008-rgb/london-tube-status";

interface LoadError {
  message: string;
}

export function App() {
  const [lines, setLines] = useState<TubeLine[] | null>(null);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LoadError | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [query, setQuery] = useState("");
  const [onlyDisrupted, setOnlyDisrupted] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const inFlight = useRef(false);
  const searchId = useId();

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const next = await fetchTubeStatus();
      const now = new Date();
      setLines(next);
      setUpdated(now);
      setError(null);
      setAnnouncement(summaryMessage(next, now));
    } catch (e) {
      const message =
        e instanceof StatusFetchError ? e.message : "Something went wrong while loading the tube status.";
      setError({ message });
      // The error notice uses role="alert", which announces it; do not repeat it here.
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, AUTO_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [autoRefresh, load]);

  const all = lines ?? [];
  const visible = filterLines(all, { query, onlyDisrupted });
  const disrupted = countDisrupted(all);
  const hasData = lines !== null;
  const initialLoading = loading && !hasData;
  const filtersActive = query.trim() !== "" || onlyDisrupted;

  return (
    <>
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to main content
      </a>
      <header className="site-header">
        <div className="wrap">
          <p className="eyebrow">Live · read-only · no key</p>
          <h1>London Underground Status</h1>
          <p className="lede">
            The live service status of every London Underground line, from the public TfL Unified API. Built to be
            usable with a keyboard only and with a screen reader, with WCAG 2.1 AA as the target.
          </p>
        </div>
      </header>

      <main id="main" className="wrap" tabIndex={-1}>
        <section className="panel controls" aria-labelledby="controls-heading">
          <h2 id="controls-heading" className="visually-hidden">
            Controls
          </h2>
          <div className="field search">
            <label htmlFor={searchId}>Search lines</label>
            <input
              id={searchId}
              type="search"
              autoComplete="off"
              spellCheck={false}
              placeholder="Line name or status, e.g. Victoria or delays"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="toggles">
            <label className="check">
              <input
                type="checkbox"
                checked={onlyDisrupted}
                onChange={(e) => setOnlyDisrupted(e.target.checked)}
              />
              Only disrupted lines
            </label>
            <label className="check">
              <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} />
              Auto-refresh every 60 seconds
            </label>
          </div>
          <div className="refresh-row">
            <button type="button" className="btn" onClick={() => void load()}>
              {loading && hasData ? "Refreshing…" : "Refresh now"}
            </button>
            <p className="updated">
              {updated ? (
                <>
                  Last updated{" "}
                  <time dateTime={updated.toISOString()}>{formatTime(updated)}</time>
                </>
              ) : initialLoading ? (
                "Loading…"
              ) : (
                "Not updated yet"
              )}
            </p>
          </div>
        </section>

        <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {announcement}
        </p>

        <section id="status" className="panel" aria-labelledby="status-heading" aria-busy={loading}>
          <div className="section-head">
            <h2 id="status-heading">Line status</h2>
            {hasData && all.length > 0 ? (
              <p className="summary">
                {disrupted === 0
                  ? `All ${all.length} lines: good service`
                  : `${disrupted} of ${all.length} lines disrupted`}
              </p>
            ) : null}
          </div>

          {error ? (
            <div className="notice notice-error" role="alert">
              <p>
                <strong>Could not load the latest status.</strong> {error.message}
                {hasData && updated ? ` Showing the status from ${formatTime(updated)}.` : ""}
              </p>
              <button type="button" className="btn" onClick={() => void load()}>
                Try again
              </button>
            </div>
          ) : null}

          {initialLoading ? (
            <p className="state">Loading the live tube status…</p>
          ) : !hasData ? (
            error ? null : (
              <p className="state">No data yet.</p>
            )
          ) : all.length === 0 ? (
            <p className="state">TfL returned no tube lines. Try refreshing in a moment.</p>
          ) : visible.length === 0 ? (
            <p className="state">
              No lines match{" "}
              {query.trim() ? (
                <>
                  “<strong>{query.trim()}</strong>”
                </>
              ) : (
                "the current filters"
              )}
              {onlyDisrupted ? (query.trim() ? " among the disrupted lines" : ": no line is disrupted right now") : ""}.{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => {
                  setQuery("");
                  setOnlyDisrupted(false);
                }}
              >
                Clear filters
              </button>
            </p>
          ) : (
            <>
              {filtersActive ? (
                <p className="filter-note">
                  Showing {visible.length} of {all.length} lines.
                </p>
              ) : null}
              <ul className="line-list">
                {visible.map((line) => (
                  <LineCard key={line.id} line={line} />
                ))}
              </ul>
            </>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap">
          <p>
            Powered by TfL Open Data. Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map
            data © and database rights 2019.
          </p>
          <p>
            Not affiliated with or endorsed by Transport for London. Status data comes from{" "}
            <a href="https://api.tfl.gov.uk/Line/Mode/tube/Status">api.tfl.gov.uk</a>.{" "}
            <a href={SOURCE_URL}>Source code on GitHub</a>.
          </p>
        </div>
      </footer>
    </>
  );
}
