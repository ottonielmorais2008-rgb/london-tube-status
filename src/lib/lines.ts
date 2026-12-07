import type { LineStatus, TubeLine } from "./types";

/** The 11 London Underground lines, in the order TfL's roundel list usually shows them alphabetically. */
export const TUBE_LINE_ORDER = [
  "bakerloo",
  "central",
  "circle",
  "district",
  "hammersmith-city",
  "jubilee",
  "metropolitan",
  "northern",
  "piccadilly",
  "victoria",
  "waterloo-city",
] as const;

/** Official TfL line colours, used only as a decorative stripe. The line name is always written out. */
export const LINE_COLOURS: Record<string, string> = {
  bakerloo: "#b36305",
  central: "#e32017",
  circle: "#ffd300",
  district: "#00782a",
  "hammersmith-city": "#f3a9bb",
  jubilee: "#a0a5a9",
  metropolitan: "#9b0056",
  northern: "#000000",
  piccadilly: "#003688",
  victoria: "#0098d4",
  "waterloo-city": "#95cdba",
};

/** TfL severity codes (GET /Line/Meta/Severity, mode tube) that mean the line is running normally. */
const NORMAL_SEVERITIES = new Set([10, 18]);

export function isNormal(status: LineStatus): boolean {
  return NORMAL_SEVERITIES.has(status.severity);
}

type Level = "good" | "minor" | "major" | "closed" | "info";

/** A coarse level used for the icon and badge style. The TfL description is always shown as text. */
export function statusLevel(status: LineStatus): Level {
  if (isNormal(status)) return "good";
  switch (status.severity) {
    case 9: // Minor Delays
    case 14: // Change of frequency
    case 17: // Issues Reported
      return "minor";
    case 1: // Closed
    case 2: // Suspended
    case 4: // Planned Closure
    case 16: // Not Running
    case 20: // Service Closed
      return "closed";
    case 0: // Special Service
    case 19: // Information
      return "info";
    default:
      return "major";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function cleanReason(reason: unknown, lineName: string): string | null {
  if (typeof reason !== "string") return null;
  let text = reason.replace(/\s+/g, " ").trim();
  // TfL usually repeats the line name at the start of the reason ("Central Line: Severe delays...").
  const prefix = new RegExp(`^${lineName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}( Line)?:\\s*`, "i");
  text = text.replace(prefix, "");
  if (!text) return null;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function parseStatuses(raw: unknown, lineName: string): LineStatus[] {
  if (!Array.isArray(raw)) return [];
  const out: LineStatus[] = [];
  for (const item of raw) {
    if (!isRecord(item)) continue;
    const severity = item.statusSeverity;
    if (typeof severity !== "number" || !Number.isFinite(severity)) continue;
    const description =
      typeof item.statusSeverityDescription === "string" && item.statusSeverityDescription.trim()
        ? item.statusSeverityDescription.trim()
        : "Status unknown";
    out.push({ severity, description, reason: cleanReason(item.reason, lineName) });
  }
  return out;
}

function orderIndex(id: string): number {
  const i = (TUBE_LINE_ORDER as readonly string[]).indexOf(id);
  return i === -1 ? TUBE_LINE_ORDER.length : i;
}

/**
 * Turns the TfL `/Line/Mode/tube/Status` payload into typed lines.
 * Throws if the payload is not an array. Entries without an id or name are skipped.
 */
export function parseLines(payload: unknown): TubeLine[] {
  if (!Array.isArray(payload)) {
    throw new TypeError("Expected an array of lines");
  }
  const lines: TubeLine[] = [];
  for (const item of payload) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== "string" || typeof item.name !== "string") continue;
    if (typeof item.modeName === "string" && item.modeName !== "tube") continue;
    const statuses = parseStatuses(item.lineStatuses, item.name);
    lines.push({
      id: item.id,
      name: item.name,
      statuses,
      disrupted: statuses.some((s) => !isNormal(s)),
    });
  }
  return lines.sort((a, b) => orderIndex(a.id) - orderIndex(b.id) || a.name.localeCompare(b.name));
}

export interface Filters {
  query: string;
  onlyDisrupted: boolean;
}

export function filterLines(lines: TubeLine[], { query, onlyDisrupted }: Filters): TubeLine[] {
  const q = query.trim().toLowerCase();
  return lines.filter((line) => {
    if (onlyDisrupted && !line.disrupted) return false;
    if (!q) return true;
    if (line.name.toLowerCase().includes(q)) return true;
    return line.statuses.some(
      (s) => s.description.toLowerCase().includes(q) || (s.reason ?? "").toLowerCase().includes(q),
    );
  });
}

export function countDisrupted(lines: TubeLine[]): number {
  return lines.filter((l) => l.disrupted).length;
}

export function formatTime(date: Date, timeZone = "Europe/London"): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone,
    timeZoneName: "short",
  }).format(date);
}

/** Sentence announced to screen readers after a load or refresh. */
export function summaryMessage(lines: TubeLine[], updated: Date | null): string {
  if (lines.length === 0) return "No tube lines were returned by TfL.";
  const disrupted = countDisrupted(lines);
  const total = lines.length;
  const lineWord = total === 1 ? "line" : "lines";
  const head =
    disrupted === 0
      ? `All ${total} ${lineWord} have a good service.`
      : `${disrupted} of ${total} ${lineWord} ${disrupted === 1 ? "is" : "are"} disrupted.`;
  return updated ? `${head} Updated at ${formatTime(updated)}.` : head;
}
