export interface LineStatus {
  severity: number;
  description: string;
  reason: string | null;
}

export interface TubeLine {
  id: string;
  name: string;
  statuses: LineStatus[];
  disrupted: boolean;
}

export type FetchErrorKind = "network" | "http" | "format";

export class StatusFetchError extends Error {
  readonly kind: FetchErrorKind;
  readonly status: number | null;

  constructor(kind: FetchErrorKind, message: string, status: number | null = null) {
    super(message);
    this.name = "StatusFetchError";
    this.kind = kind;
    this.status = status;
  }
}
