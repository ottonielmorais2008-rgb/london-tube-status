import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { TFL_TUBE_STATUS_URL, fetchTubeStatus } from "../src/lib/tfl";
import { StatusFetchError } from "../src/lib/types";

const fixture = readFileSync("tests/fixtures/tube-status.json", "utf8");

describe("fetchTubeStatus", () => {
  it("reads and parses the TfL tube status endpoint", async () => {
    const fetchMock = vi.fn(async () => new Response(fixture, { status: 200 }));
    const lines = await fetchTubeStatus(fetchMock);
    expect(fetchMock).toHaveBeenCalledWith(TFL_TUBE_STATUS_URL, expect.objectContaining({}));
    expect(lines).toHaveLength(11);
  });

  it("reports a network failure", async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    const error = await fetchTubeStatus(fetchMock).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StatusFetchError);
    expect((error as StatusFetchError).kind).toBe("network");
  });

  it("reports an HTTP error with its status code", async () => {
    const fetchMock = vi.fn(async () => new Response("rate limited", { status: 429, statusText: "Too Many Requests" }));
    const error = (await fetchTubeStatus(fetchMock).catch((e: unknown) => e)) as StatusFetchError;
    expect(error.kind).toBe("http");
    expect(error.status).toBe(429);
    expect(error.message).toContain("HTTP 429");
  });

  it("reports invalid JSON and unexpected shapes", async () => {
    const badJson = vi.fn(async () => new Response("<html>", { status: 200 }));
    expect(((await fetchTubeStatus(badJson).catch((e: unknown) => e)) as StatusFetchError).kind).toBe("format");
    const badShape = vi.fn(async () => new Response('{"error":"x"}', { status: 200 }));
    expect(((await fetchTubeStatus(badShape).catch((e: unknown) => e)) as StatusFetchError).kind).toBe("format");
  });
});
