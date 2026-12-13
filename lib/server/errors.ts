import { NextResponse } from "next/server";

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

export function jsonError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message } },
      { status: err.status },
    );
  }
  console.error("Unhandled API error:", err);
  return NextResponse.json(
    { error: { code: "INVALID_REQUEST", message: "Unexpected server error." } },
    { status: 500 },
  );
}
