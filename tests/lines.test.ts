import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  countDisrupted,
  filterLines,
  formatTime,
  parseLines,
  statusLevel,
  summaryMessage,
} from "../src/lib/lines";

const fixture: unknown = JSON.parse(readFileSync("tests/fixtures/tube-status.json", "utf8"));

describe("parseLines", () => {
  it("parses the captured TfL response into 11 tube lines in alphabetical order", () => {
    const lines = parseLines(fixture);
    expect(lines).toHaveLength(11);
    expect(lines.map((l) => l.name)).toEqual([
      "Bakerloo",
      "Central",
      "Circle",
      "District",
      "Hammersmith & City",
      "Jubilee",
      "Metropolitan",
      "Northern",
      "Piccadilly",
      "Victoria",
      "Waterloo & City",
    ]);
  });

  it("marks disrupted lines and keeps the reason without the repeated line name", () => {
    const lines = parseLines(fixture);
    const central = lines.find((l) => l.id === "central")!;
    expect(central.disrupted).toBe(true);
    expect(central.statuses[0].description).toBe("Severe Delays");
    expect(central.statuses[0].reason).toMatch(/^Severe delays due to train cancellations\./);
    const bakerloo = lines.find((l) => l.id === "bakerloo")!;
    expect(bakerloo.disrupted).toBe(false);
    expect(bakerloo.statuses[0].reason).toBeNull();
    expect(countDisrupted(lines)).toBe(2);
  });

  it("returns an empty list for an empty array", () => {
    expect(parseLines([])).toEqual([]);
  });

  it("throws when the payload is not an array", () => {
    expect(() => parseLines({ message: "nope" })).toThrow(TypeError);
    expect(() => parseLines(null)).toThrow(TypeError);
  });

  it("skips malformed entries and non-tube lines, and tolerates missing statuses", () => {
    const lines = parseLines([
      null,
      { id: 5, name: "Bad" },
      { id: "dlr", name: "DLR", modeName: "dlr", lineStatuses: [] },
      { id: "northern", name: "Northern", modeName: "tube" },
      { id: "victoria", name: "Victoria", modeName: "tube", lineStatuses: [{ statusSeverity: "x" }] },
    ]);
    expect(lines.map((l) => l.id)).toEqual(["northern", "victoria"]);
    expect(lines.every((l) => l.statuses.length === 0 && !l.disrupted)).toBe(true);
  });

  it("keeps several statuses on one line", () => {
    const lines = parseLines([
      {
        id: "circle",
        name: "Circle",
        lineStatuses: [
          { statusSeverity: 3, statusSeverityDescription: "Part Suspended", reason: "Circle Line: No service between A and B." },
          { statusSeverity: 9, statusSeverityDescription: "Minor Delays" },
        ],
      },
    ]);
    expect(lines[0].statuses.map((s) => s.description)).toEqual(["Part Suspended", "Minor Delays"]);
    expect(lines[0].statuses[0].reason).toBe("No service between A and B.");
    expect(lines[0].disrupted).toBe(true);
  });
});

describe("statusLevel", () => {
  it("maps TfL severity codes to coarse levels", () => {
    const level = (severity: number) => statusLevel({ severity, description: "", reason: null });
    expect(level(10)).toBe("good");
    expect(level(18)).toBe("good");
    expect(level(9)).toBe("minor");
    expect(level(6)).toBe("major");
    expect(level(3)).toBe("major");
    expect(level(2)).toBe("closed");
    expect(level(4)).toBe("closed");
    expect(level(19)).toBe("info");
  });
});

describe("filterLines", () => {
  const lines = parseLines(fixture);

  it("filters by line name, case-insensitively", () => {
    expect(filterLines(lines, { query: "  vict", onlyDisrupted: false }).map((l) => l.id)).toEqual(["victoria"]);
  });

  it("also matches status text and reasons", () => {
    expect(filterLines(lines, { query: "severe", onlyDisrupted: false }).map((l) => l.id)).toEqual(["central"]);
  });

  it("keeps only disrupted lines when asked", () => {
    expect(filterLines(lines, { query: "", onlyDisrupted: true }).map((l) => l.id)).toEqual(["central", "jubilee"]);
  });

  it("combines both filters", () => {
    expect(filterLines(lines, { query: "jubilee", onlyDisrupted: true }).map((l) => l.id)).toEqual(["jubilee"]);
    expect(filterLines(lines, { query: "bakerloo", onlyDisrupted: true })).toEqual([]);
  });
});

describe("summary and time", () => {
  it("summarises the network for screen readers", () => {
    const lines = parseLines(fixture);
    const at = new Date("2026-12-07T20:00:00Z");
    expect(summaryMessage(lines, at)).toBe("2 of 11 lines are disrupted. Updated at 20:00:00 GMT.");
    expect(summaryMessage([], null)).toBe("No tube lines were returned by TfL.");
    const good = lines.map((l) => ({ ...l, disrupted: false }));
    expect(summaryMessage(good, null)).toBe("All 11 lines have a good service.");
  });

  it("formats times in London time", () => {
    expect(formatTime(new Date("2026-07-01T11:30:05Z"))).toBe("12:30:05 BST");
  });
});
