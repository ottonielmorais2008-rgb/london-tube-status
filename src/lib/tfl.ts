import { parseLines } from "./lines";
import { StatusFetchError, type TubeLine } from "./types";

export const TFL_TUBE_STATUS_URL = "https://api.tfl.gov.uk/Line/Mode/tube/Status";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * Reads the live status of every London Underground line from the public TfL Unified API.
 * No key is needed, and TfL sends `Access-Control-Allow-Origin: *`, so the browser calls it directly.
 */
export async function fetchTubeStatus(
  fetchImpl: FetchLike = fetch,
  signal?: AbortSignal,
): Promise<TubeLine[]> {
  let response: Response;
  try {
    response = await fetchImpl(TFL_TUBE_STATUS_URL, { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new StatusFetchError("network", "Could not reach the TfL API. Check your internet connection and try again.");
  }

  if (!response.ok) {
    throw new StatusFetchError(
      "http",
      `The TfL API answered with HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ""}. Try again in a moment.`,
      response.status,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new StatusFetchError("format", "The TfL API returned a response that is not valid JSON.");
  }

  try {
    return parseLines(payload);
  } catch {
    throw new StatusFetchError("format", "The TfL API returned data in an unexpected format.");
  }
}
