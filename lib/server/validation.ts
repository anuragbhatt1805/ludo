import { z } from "zod";
import { PLAYER_COLOURS } from "@/lib/game/constants";
import { ApiError } from "./errors";

const MAX_BODY_BYTES = 4096;

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  if (!origin) {
    return;
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) {
    return;
  }
  try {
    const originUrl = new URL(origin);
    if (originUrl.host !== host) {
      throw new ApiError(403, "INVALID_REQUEST", "Cross-origin request rejected.");
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(403, "INVALID_REQUEST", "Invalid request origin.");
  }
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && Number(contentLength) > MAX_BODY_BYTES) {
    throw new ApiError(413 as number, "INVALID_REQUEST", "Request body too large.");
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    throw new ApiError(413 as number, "INVALID_REQUEST", "Request body too large.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = raw.length > 0 ? JSON.parse(raw) : {};
  } catch {
    throw new ApiError(400, "INVALID_REQUEST", "Malformed JSON body.");
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    throw new ApiError(
      400,
      "INVALID_REQUEST",
      result.error.issues[0]?.message ?? "Invalid request payload.",
    );
  }

  return result.data;
}

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "Display name must be at least 2 characters.")
  .max(20, "Display name must be at most 20 characters.")
  .refine((val) => !/[\r\n\0]/.test(val), "Display name contains invalid characters.");

export const createRoomSchema = z.object({
  displayName: displayNameSchema,
});

export const joinRoomSchema = z.object({
  displayName: displayNameSchema.optional(),
});

export const colourSchema = z.object({
  colour: z.enum(PLAYER_COLOURS),
});

export const readySchema = z.object({
  ready: z.boolean(),
});

export const startGameSchema = z.object({
  houseCount: z.number().int().min(4).max(8),
});

export const houseCountSchema = startGameSchema;

export const rollActionSchema = z.object({
  actionId: z.string().uuid(),
  version: z.number().int().min(1),
});

export const moveActionSchema = z.object({
  actionId: z.string().uuid(),
  version: z.number().int().min(1),
  tokenIds: z.array(z.number().int().min(0).max(3)).min(1).max(2),
  number: z.number().int().min(1).max(6),
  mode: z.enum(["single", "pair"]),
});
