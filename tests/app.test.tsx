import { readFileSync } from "node:fs";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App, AUTO_REFRESH_MS } from "../src/App";
import { runAxe } from "./a11y-setup";

const fixture = readFileSync("tests/fixtures/tube-status.json", "utf8");

function ok(body = fixture) {
  return vi.fn(async () => new Response(body, { status: 200, headers: { "content-type": "application/json" } }));
}

beforeEach(() => {
  vi.stubGlobal("fetch", ok());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function renderLoaded() {
  render(<App />);
  await screen.findByRole("heading", { level: 3, name: "Bakerloo" });
}

describe("London Underground Status app", () => {
  it("shows a loading state, then every tube line with its status", async () => {
    render(<App />);
    expect(screen.getByText("Loading the live tube status…")).toBeTruthy();
    await screen.findByRole("heading", { level: 3, name: "Bakerloo" });
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(11);
    const central = items.find((li) => within(li).queryByRole("heading", { name: "Central" }))!;
    expect(within(central).getByText("Severe Delays")).toBeTruthy();
    expect(within(central).getByText(/^Severe delays due to train cancellations/)).toBeTruthy();
    expect(screen.getByText("2 of 11 lines disrupted")).toBeTruthy();
  });

  it("shows the last-updated time", async () => {
    await renderLoaded();
    const updated = screen.getByText(/Last updated/).querySelector("time");
    expect(updated?.getAttribute("datetime")).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("announces the summary in a polite live region", async () => {
    const { container } = render(<App />);
    await screen.findByRole("heading", { level: 3, name: "Bakerloo" });
    const live = container.querySelector('[aria-live="polite"]')!;
    expect(live.getAttribute("role")).toBe("status");
    expect(live.textContent).toMatch(/^2 of 11 lines are disrupted\. Updated at /);
  });

  it("filters by search and by 'only disrupted'", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.type(screen.getByLabelText("Search lines"), "vict");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByText("Showing 1 of 11 lines.")).toBeTruthy();
    await user.clear(screen.getByLabelText("Search lines"));
    await user.click(screen.getByLabelText("Only disrupted lines"));
    expect(screen.getAllByRole("listitem").map((li) => within(li).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Central",
      "Jubilee",
    ]);
  });

  it("shows a clear message when no line matches, and clears the filters", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.type(screen.getByLabelText("Search lines"), "zzz");
    expect(screen.getByText(/No lines match/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(11);
  });

  it("refreshes on demand", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    expect(fetch).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: /Refresh/ }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  });

  it("auto-refreshes every 60 seconds and can be switched off", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await renderLoaded();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(AUTO_REFRESH_MS);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    await user.click(screen.getByLabelText("Auto-refresh every 60 seconds"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(AUTO_REFRESH_MS * 3);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("shows an HTTP error with a Try again button", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503, statusText: "Service Unavailable" })));
    const user = userEvent.setup();
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("HTTP 503");
    vi.stubGlobal("fetch", ok());
    await user.click(within(alert).getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { level: 3, name: "Bakerloo" });
  });

  it("shows a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    render(<App />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not reach the TfL API");
  });

  it("keeps the previous data when a refresh fails", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await user.click(screen.getByRole("button", { name: /Refresh/ }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/Showing the status from/);
    expect(screen.getAllByRole("listitem")).toHaveLength(11);
  });

  it("shows an empty state when TfL returns no lines", async () => {
    vi.stubGlobal("fetch", ok("[]"));
    render(<App />);
    expect(await screen.findByText("TfL returned no tube lines. Try refreshing in a moment.")).toBeTruthy();
  });

  it("can be operated with the keyboard only", async () => {
    const user = userEvent.setup();
    await renderLoaded();
    await user.tab();
    expect(document.activeElement?.textContent).toBe("Skip to main content");
    await user.keyboard("{Enter}");
    expect(document.activeElement?.id).toBe("main");
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("Search lines"));
    await user.keyboard("jub");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("Only disrupted lines"));
    await user.keyboard(" ");
    expect((screen.getByLabelText("Only disrupted lines") as HTMLInputElement).checked).toBe(true);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText("Auto-refresh every 60 seconds"));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Refresh/ }));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  });
});

describe("automated accessibility checks (axe-core, WCAG 2.0/2.1 A and AA)", () => {
  it("has no violations with live data", async () => {
    await renderLoaded();
    expect(await runAxe()).toEqual([]);
  });

  it("has no violations in the error state", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    render(<App />);
    await screen.findByRole("alert");
    expect(await runAxe()).toEqual([]);
  });

  it("has no violations in the empty state", async () => {
    vi.stubGlobal("fetch", ok("[]"));
    render(<App />);
    await screen.findByText("TfL returned no tube lines. Try refreshing in a moment.");
    expect(await runAxe()).toEqual([]);
  });

  it("has no violations while loading", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    render(<App />);
    expect(screen.getByText("Loading the live tube status…")).toBeTruthy();
    expect(await runAxe()).toEqual([]);
  });
});
