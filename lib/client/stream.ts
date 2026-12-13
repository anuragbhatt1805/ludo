"use client";

import type { GamePayload } from "@/lib/server/game-service";
import type { RoomSnapshot } from "@/lib/server/repo";
import { getSeatToken } from "./seat-store";

export interface StreamHandlers {
  onLobby: (room: RoomSnapshot) => void;
  onState: (payload: GamePayload) => void;
  onStatusChange?: (connected: boolean) => void;
  onFatalError?: (message: string) => void;
}

const BACKOFF_MS = [1000, 2000, 5000] as const;

export function connectRoomStream(
  code: string,
  handlers: StreamHandlers,
): () => void {
  const normalized = code.trim().toUpperCase();
  const outerAbort = new AbortController();
  let lastVersion = 0;
  let retryIndex = 0;

  async function runLoop() {
    while (!outerAbort.signal.aborted) {
      const token = getSeatToken(normalized);
      if (!token) {
        handlers.onFatalError?.("Missing seat token.");
        return;
      }

      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(normalized)}/stream`,
          {
            method: "GET",
            headers: {
              accept: "text/event-stream",
              "x-seat-token": token,
            },
            cache: "no-store",
            signal: outerAbort.signal,
          },
        );

        if (res.status === 401 || res.status === 403 || res.status === 404) {
          const errJson = (await res.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          handlers.onStatusChange?.(false);
          handlers.onFatalError?.(
            errJson.error?.message ?? "Disconnected from room.",
          );
          return;
        }

        if (!res.ok || !res.body) {
          throw new Error(`Stream HTTP ${res.status}`);
        }

        handlers.onStatusChange?.(true);
        retryIndex = 0;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!outerAbort.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            if (!frame.trim() || frame.startsWith(":")) {
              continue;
            }
            let eventName = "message";
            const dataLines: string[] = [];
            for (const line of frame.split("\n")) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (dataLines.length === 0) continue;

            const parsed = JSON.parse(dataLines.join("\n")) as unknown;
            if (eventName === "lobby") {
              const lobbyMsg = parsed as { room: RoomSnapshot };
              handlers.onLobby(lobbyMsg.room);
            } else if (eventName === "state") {
              const stateMsg = parsed as GamePayload;
              if (stateMsg.version > lastVersion) {
                lastVersion = stateMsg.version;
                handlers.onState(stateMsg);
              }
            }
          }
        }
      } catch {
        if (outerAbort.signal.aborted) return;
      }

      handlers.onStatusChange?.(false);
      const waitMs =
        BACKOFF_MS[Math.min(retryIndex, BACKOFF_MS.length - 1)] ?? 5000;
      retryIndex += 1;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  void runLoop();

  return () => {
    outerAbort.abort();
  };
}
