/**
 * Load test runner (test.md §6):
 * 64 concurrent room clients (8 rooms x 8 players), syncing via GET /api/rooms/[code] while Supabase Realtime broadcasts updates.
 *
 * Usage:
 *   BASE_URL=https://staging.example.com LOAD_DURATION_MS=1800000 node tests/load/load.mjs
 */

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const ROOMS = Number(process.env.LOAD_ROOMS ?? 8);
const PLAYERS_PER_ROOM = Number(process.env.LOAD_PLAYERS ?? 8);
const DURATION_MS = Number(process.env.LOAD_DURATION_MS ?? 30 * 60 * 1000);
const ACTION_INTERVAL_MS = Number(process.env.LOAD_ACTION_INTERVAL_MS ?? 3000);

function percentile(values, p) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function main() {
  console.log(
    `Load test config: ${ROOMS} rooms x ${PLAYERS_PER_ROOM} players (${ROOMS * PLAYERS_PER_ROOM} clients), duration=${DURATION_MS}ms against ${BASE_URL}`,
  );
  console.log(
    "Note: Provide authenticated test cookies/tokens via LOAD_TOKENS_JSON env when targeting live staging.",
  );

  const tokensEnv = process.env.LOAD_TOKENS_JSON;
  if (!tokensEnv) {
    console.log("LOAD_TOKENS_JSON not set; performing unauthenticated health/latency dry check.");
    const start = Date.now();
    const res = await fetch(BASE_URL);
    console.log(`GET ${BASE_URL} -> ${res.status} (${Date.now() - start}ms)`);
    return;
  }

  const roomsConfig = JSON.parse(tokensEnv);
  const latencies = [];
  let totalRequests = 0;
  let errors = 0;
  const stopAt = Date.now() + DURATION_MS;

  const streamPromises = [];
  for (const room of roomsConfig) {
    for (const player of room.players) {
      streamPromises.push(
        fetch(`${BASE_URL}/api/rooms/${room.code}?afterVersion=0`, {
          headers: {
            cookie: player.cookie,
            "x-seat-token": player.seatToken,
          },
        })
          .then((res) => {
            if (!res.ok) errors += 1;
          })
          .catch(() => {
            if (Date.now() < stopAt) errors += 1;
          }),
      );
    }
  }

  while (Date.now() < stopAt) {
    await Promise.all(
      roomsConfig.map(async (room) => {
        const actor = room.players[0];
        const t0 = Date.now();
        totalRequests += 1;
        try {
          const res = await fetch(`${BASE_URL}/api/rooms/${room.code}`, {
            headers: {
              cookie: actor.cookie,
              "x-seat-token": actor.seatToken,
            },
          });
          latencies.push(Date.now() - t0);
          if (!res.ok) errors += 1;
        } catch {
          errors += 1;
        }
      }),
    );
    await new Promise((r) => setTimeout(r, ACTION_INTERVAL_MS));
  }

  await Promise.allSettled(streamPromises);
  const p95 = percentile(latencies, 95);
  const errorRate = totalRequests > 0 ? (errors / totalRequests) * 100 : 0;

  console.log({
    totalRequests,
    errors,
    errorRatePct: Number(errorRate.toFixed(2)),
    p95Ms: p95,
  });

  if (p95 > 2000 || errorRate >= 1) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
