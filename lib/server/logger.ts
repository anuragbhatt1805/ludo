import crypto from "node:crypto";
import { after } from "next/server";

export type LogLevel = "info" | "warn" | "error";

export interface LogEntry {
  _time: string;
  level: LogLevel;
  event: string;
  env: string;
  [key: string]: unknown;
}

export function createRequestId(): string {
  return crypto.randomUUID().slice(0, 8);
}

export function sanitizeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    const extra = err as Error & {
      code?: unknown;
      status?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    return {
      name: err.name,
      message: err.message,
      code: extra.code ?? undefined,
      status: extra.status ?? undefined,
      details: extra.details ?? undefined,
      hint: extra.hint ?? undefined,
      stack: err.stack?.split("\n").slice(0, 6).join("\n"),
    };
  }
  if (typeof err === "object" && err !== null) {
    const rec = err as Record<string, unknown>;
    return {
      message: typeof rec.message === "string" ? rec.message : "Unknown object error",
      code: rec.code ?? undefined,
      details: rec.details ?? undefined,
      hint: rec.hint ?? undefined,
    };
  }
  return { message: String(err) };
}

async function sendToAxiom(entry: LogEntry): Promise<void> {
  const token = process.env.AXIOM_TOKEN;
  const dataset = process.env.AXIOM_DATASET;
  if (!token || !dataset) {
    return;
  }

  try {
    await fetch(
      `https://api.axiom.co/v1/datasets/${encodeURIComponent(dataset)}/ingest`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          "content-type": "application/json",
        },
        body: JSON.stringify([entry]),
        signal: AbortSignal.timeout(3000),
      },
    );
  } catch {
    // Logging must never break application responses
  }
}

export function logEvent(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const entry: LogEntry = {
    _time: new Date().toISOString(),
    level,
    event,
    env: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
    ...fields,
  };

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }

  if (!process.env.AXIOM_TOKEN || !process.env.AXIOM_DATASET) {
    return;
  }

  try {
    after(() => sendToAxiom(entry));
  } catch {
    // Outside Next.js request scope (e.g. unit tests / scripts)
    void sendToAxiom(entry);
  }
}
