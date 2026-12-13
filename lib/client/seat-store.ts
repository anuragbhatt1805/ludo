"use client";

/**
 * In-memory seat token store keyed by uppercase room invite code.
 * Guests never persist tokens to storage so a page reload forfeits the seat (FR-19).
 */
const seatTokens = new Map<string, string>();

export function setSeatToken(code: string, token: string): void {
  seatTokens.set(code.trim().toUpperCase(), token);
}

export function getSeatToken(code: string): string | null {
  return seatTokens.get(code.trim().toUpperCase()) ?? null;
}

export function clearSeatToken(code: string): void {
  seatTokens.delete(code.trim().toUpperCase());
}
