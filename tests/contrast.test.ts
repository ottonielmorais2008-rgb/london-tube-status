import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles.css", "utf8");

function token(name: string): string {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`Missing colour token --${name}`);
  return m[1];
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const textPairs: [string, string, string][] = [
  ["body text", "text", "bg"],
  ["body text on panel", "text", "panel"],
  ["muted text on panel", "muted", "panel"],
  ["links", "link", "panel"],
  ["good badge", "good-fg", "good-bg"],
  ["minor badge", "minor-fg", "minor-bg"],
  ["major badge", "major-fg", "major-bg"],
  ["closed badge", "closed-fg", "closed-bg"],
  ["info badge", "info-fg", "info-bg"],
];

const uiPairs: [string, string, string][] = [
  ["input border on panel", "border", "panel"],
  ["focus ring on panel", "focus", "panel"],
  ["focus ring on background", "focus", "bg"],
  ["good badge border", "good-border", "good-bg"],
  ["minor badge border", "minor-border", "minor-bg"],
  ["major badge border", "major-border", "major-bg"],
  ["info badge border", "info-border", "info-bg"],
];

describe("WCAG 2.1 AA colour contrast of the design tokens", () => {
  it.each(textPairs)("%s is at least 4.5:1 (1.4.3)", (_label, fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiPairs)("%s is at least 3:1 (1.4.11)", (_label, fg, bg) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(3);
  });

  it("header text and links are at least 4.5:1 on the dark header", () => {
    expect(contrast("#f9fafb", "#111827")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#e5e7eb", "#111827")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#fcd34d", "#111827")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#ffffff", "#1d4ed8")).toBeGreaterThanOrEqual(4.5);
  });
});
