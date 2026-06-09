import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

const VALID_TIERS = new Set(["HT1", "HT2", "HT3", "HT4", "HT5", "LT1", "LT2", "LT3", "LT4", "LT5"]);

function jsonError(message: string, status: number, details?: Record<string, unknown>) {
  console.error(`[tier-update] ${status} ${message}`, details ?? "");
  return new Response(
    JSON.stringify({ success: false, error: message, ...(details ?? {}) }),
    { status, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
  );
}

export default async (req: Request) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Bot-Secret",
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== "POST") {
    return jsonError("Method not allowed — use POST", 405);
  }

  /* ── Auth ───────────────────────────────────────────────── */
  const secret = req.headers.get("x-bot-secret");
  const botSecret = process.env.BOT_SECRET;

  if (!botSecret) {
    return jsonError("Server misconfiguration: BOT_SECRET not set", 500);
  }
  if (!secret) {
    return jsonError("Missing X-Bot-Secret header", 401);
  }
  if (secret !== botSecret) {
    return jsonError("Invalid X-Bot-Secret", 401);
  }

  /* ── Parse body ─────────────────────────────────────────── */
  let body: { ign?: unknown; tier?: unknown; gamemode?: unknown; userId?: unknown; guildId?: unknown };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body — could not parse request", 400);
  }

  const { ign, tier, gamemode, userId, guildId } = body;

  /* ── Validate fields ────────────────────────────────────── */
  if (!ign || typeof ign !== "string" || ign.trim() === "") {
    return jsonError("Missing or invalid field: ign (player username)", 400, { received: { ign } });
  }
  if (!tier || typeof tier !== "string" || tier.trim() === "") {
    return jsonError("Missing or invalid field: tier", 400, { received: { tier } });
  }
  if (!gamemode || typeof gamemode !== "string" || gamemode.trim() === "") {
    return jsonError("Missing or invalid field: gamemode", 400, { received: { gamemode } });
  }

  const tierUpper = tier.trim().toUpperCase();
  if (!VALID_TIERS.has(tierUpper)) {
    return jsonError(
      `Invalid tier "${tier}". Must be one of: ${[...VALID_TIERS].join(", ")}`,
      400,
      { received: tier, valid: [...VALID_TIERS] }
    );
  }

  const ignClean = ign.trim();
  const gmClean = gamemode.trim().toLowerCase();
  const now = new Date().toISOString();

  /* ── Upsert player blob ─────────────────────────────────── */
  const playerStore = getStore("players");
  const playerKey = ignClean.toLowerCase();

  // Fetch existing or create new player record
  const existing: {
    ign: string;
    userId?: string;
    guildId?: string;
    tiers: Record<string, { tier: string; updatedAt: string }>;
    createdAt: string;
  } = (await playerStore.get(playerKey, { type: "json" }) as any) ?? {
    ign: ignClean,
    tiers: {},
    createdAt: now,
  };

  // Keep existing values, only update what changed
  existing.ign = ignClean;
  if (userId && typeof userId === "string") existing.userId = userId;
  if (guildId && typeof guildId === "string") existing.guildId = guildId;
  if (!existing.tiers) existing.tiers = {};

  // Upsert this gamemode's tier — other gamemodes are untouched
  existing.tiers[gmClean] = { tier: tierUpper, updatedAt: now };

  await playerStore.setJSON(playerKey, existing);

  /* ── Write audit log ────────────────────────────────────── */
  const logStore = getStore("logs");
  const logKey = `${Date.now()}-${playerKey}-${gmClean}`;
  await logStore.setJSON(logKey, {
    ign: ignClean,
    tier: tierUpper,
    gamemode: gmClean,
    timestamp: now,
    userId: userId ?? null,
    guildId: guildId ?? null,
  });

  console.log(`[tier-update] OK — ${ignClean} → ${tierUpper} in ${gmClean}`);

  return new Response(
    JSON.stringify({
      success: true,
      ign: ignClean,
      tier: tierUpper,
      gamemode: gmClean,
      updatedAt: now,
      gamemodesRanked: Object.keys(existing.tiers).length,
    }),
    { status: 200, headers }
  );
};

export const config: Config = { path: "/api/tier-update" };
