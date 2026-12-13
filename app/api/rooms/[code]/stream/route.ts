import crypto from "node:crypto";
import type { GameEvent } from "@/lib/game";
import { requireVerifiedUser, verifySeatToken } from "@/lib/server/auth";
import { jsonError } from "@/lib/server/errors";
import { processExpiredRoom } from "@/lib/server/expiry";
import { getGamePayload } from "@/lib/server/game-service";
import { enforceRateLimit } from "@/lib/server/rate-limit";
import { getRoomSnapshot, requireRoomMember, type RoomRow } from "@/lib/server/repo";
import { createAdminSupabaseClient } from "@/lib/server/supabase";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

const POLL_INTERVAL_MS = 750;
const PING_INTERVAL_MS = 15_000;
const STREAM_MAX_MS = 280_000;

function formatSseFrame(opts: {
  id?: number | string;
  event?: string;
  data: unknown;
}): string {
  const lines: string[] = [];
  if (opts.id !== undefined) {
    lines.push(`id: ${opts.id}`);
  }
  if (opts.event) {
    lines.push(`event: ${opts.event}`);
  }
  lines.push(`data: ${JSON.stringify(opts.data)}`);
  return `${lines.join("\n")}\n\n`;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      resolve();
    }
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> },
) {
  try {
    const { code } = await context.params;
    const user = await requireVerifiedUser();
    await enforceRateLimit("stream", user.id);
    const seatToken = request.headers.get("x-seat-token");
    const { room, player } = await requireRoomMember(code, user.id, seatToken);

    const streamId = crypto.randomUUID();
    const admin = createAdminSupabaseClient();
    const { error: streamErr } = await admin
      .from("room_players")
      .update({ stream_id: streamId })
      .eq("room_id", room.id)
      .eq("user_id", user.id);
    if (streamErr) throw streamErr;

    const role: "player" | "viewer" =
      player.state === "removed" ? "viewer" : "player";
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const startedAt = Date.now();
        let lastPingAt = Date.now();
        let lastLobbyVersion = 0;
        let lastGameVersion = 0;

        const send = (chunk: string) => {
          if (!request.signal.aborted) {
            controller.enqueue(encoder.encode(chunk));
          }
        };

        try {
          if (room.status === "lobby") {
            const snapshot = await getRoomSnapshot(room.id, user.id, role);
            lastLobbyVersion = snapshot.lobbyVersion;
            send(
              formatSseFrame({
                event: "lobby",
                data: { lobbyVersion: snapshot.lobbyVersion, room: snapshot },
              }),
            );
          } else {
            const payload = await getGamePayload(room.id, user.id, role, []);
            lastGameVersion = payload.version;
            lastLobbyVersion = payload.room.lobbyVersion;
            send(
              formatSseFrame({
                id: payload.version,
                event: "state",
                data: payload,
              }),
            );
          }

          while (
            !request.signal.aborted &&
            Date.now() - startedAt < STREAM_MAX_MS
          ) {
            await sleep(POLL_INTERVAL_MS, request.signal);
            if (request.signal.aborted) break;

            const [seatOutcome, roomOutcome, gsOutcome] = await Promise.all([
              admin
                .from("room_players")
                .select("stream_id, seat_token_hash, state")
                .eq("room_id", room.id)
                .eq("user_id", user.id)
                .maybeSingle(),
              admin
                .from("rooms")
                .select("status, lobby_version")
                .eq("id", room.id)
                .maybeSingle(),
              admin
                .from("game_states")
                .select("version, deadline_at")
                .eq("room_id", room.id)
                .maybeSingle(),
            ]);

            const currentSeat = seatOutcome.data;
            const currentRoom = roomOutcome.data as Pick<
              RoomRow,
              "status" | "lobby_version"
            > | null;

            if (
              !currentSeat ||
              !currentRoom ||
              currentSeat.stream_id !== streamId ||
              !verifySeatToken(seatToken, currentSeat.seat_token_hash)
            ) {
              break;
            }

            const currentRole: "player" | "viewer" =
              currentSeat.state === "removed" ? "viewer" : "player";

            if (currentRoom.status === "lobby") {
              if (Number(currentRoom.lobby_version) !== lastLobbyVersion) {
                const snapshot = await getRoomSnapshot(
                  room.id,
                  user.id,
                  currentRole,
                );
                lastLobbyVersion = snapshot.lobbyVersion;
                send(
                  formatSseFrame({
                    event: "lobby",
                    data: { lobbyVersion: snapshot.lobbyVersion, room: snapshot },
                  }),
                );
              }
            } else {
              let gs = gsOutcome.data as {
                version: number;
                deadline_at: string | null;
              } | null;

              if (gs?.deadline_at && Date.parse(gs.deadline_at) <= Date.now()) {
                const expired = await processExpiredRoom(room.id);
                if (expired) {
                  const { data: refreshedGs } = await admin
                    .from("game_states")
                    .select("version, deadline_at")
                    .eq("room_id", room.id)
                    .maybeSingle();
                  gs = refreshedGs as typeof gs;
                }
              }

              const currentVersion = gs ? Number(gs.version) : 0;
              if (currentVersion > lastGameVersion) {
                const [{ data: evRows }, payload] = await Promise.all([
                  admin
                    .from("game_events")
                    .select("payload")
                    .eq("room_id", room.id)
                    .gt("version", lastGameVersion)
                    .lte("version", currentVersion)
                    .order("version", { ascending: true })
                    .order("seq", { ascending: true }),
                  getGamePayload(room.id, user.id, currentRole, []),
                ]);

                const events = (evRows ?? []).map(
                  (r) => r.payload as GameEvent,
                );
                payload.events = events;
                lastGameVersion = payload.version;
                lastLobbyVersion = payload.room.lobbyVersion;
                send(
                  formatSseFrame({
                    id: payload.version,
                    event: "state",
                    data: payload,
                  }),
                );
              }
            }

            if (Date.now() - lastPingAt >= PING_INTERVAL_MS) {
              lastPingAt = Date.now();
              send(": ping\n\n");
            }
          }
        } catch (err) {
          console.error("SSE stream error:", err);
        } finally {
          try {
            controller.close();
          } catch {
            // Stream already closed
          }
        }
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
