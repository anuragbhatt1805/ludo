import crypto from "node:crypto";

/**
 * Draws a uniform integer in 1..96 (exact multiple of 6 within 1..100)
 * and maps via modulo 6 to an unbiased die roll in 1..6 inclusive.
 */
export function rollDie(): number {
  const raw = crypto.randomInt(1, 97);
  return ((raw - 1) % 6) + 1;
}
