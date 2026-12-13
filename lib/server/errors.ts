import { NextResponse } from "next/server";
import { createRequestId, logEvent, sanitizeError } from "./logger";

export type ApiErrorCode =
  | "NOT_SIGNED_IN"
  | "NOT_IN_ROOM"
  | "BAD_SEAT_TOKEN"
  | "NOT_YOUR_TURN"
  | "NOT_HOST"
  | "VIEW_ONLY"
  | "ROOM_NOT_FOUND"
  | "VERSION_CONFLICT"
  | "ROOM_FULL"
  | "ALREADY_STARTED"
  | "COLOUR_TAKEN"
  | "ILLEGAL_MOVE"
  | "RATE_LIMITED"
  | "INVALID_REQUEST";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export interface ErrorLogContext {
  route?: string;
  method?: string;
}

export function jsonError(
  err: unknown,
  context: ErrorLogContext = {},
): NextResponse {
  const requestId = createRequestId();

  if (err instanceof ApiError) {
    logEvent(err.status >= 500 ? "error" : "warn", "api.error", {
      requestId,
      status: err.status,
      code: err.code,
      message: err.message,
      ...context,
    });
    return NextResponse.json(
      { error: { code: err.code, message: err.message, requestId } },
      { status: err.status },
    );
  }

  logEvent("error", "api.unhandled_error", {
    requestId,
    status: 500,
    ...context,
    error: sanitizeError(err),
  });

  return NextResponse.json(
    {
      error: {
        code: "INVALID_REQUEST",
        message: "Unexpected server error.",
        requestId,
      },
    },
    { status: 500 },
  );
}
