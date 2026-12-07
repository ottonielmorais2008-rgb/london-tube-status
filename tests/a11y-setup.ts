import axe from "axe-core";

export const WCAG_AA_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

export async function runAxe(container: Element = document.body) {
  const results = await axe.run(container, {
    runOnly: { type: "tag", values: WCAG_AA_TAGS },
  });
  return results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => n.target.join(" ")),
  }));
}
