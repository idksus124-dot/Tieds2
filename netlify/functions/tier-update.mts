import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

const VALID_TIERS = new Set(["HT1", "HT2", "HT3", "HT4", "HT5", "LT1", "LT2", "LT3", "LT4", "LT5"]);
const VALID_ACTIONS = new Set(["ADD", "UPDATE", "REMOVE"]);

const RESPONSE_HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Bot-Secret",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: RESPONSE_HEADERS });
}

function jsonError(message: string, status: number, details?: Record<string, unknown>) {
  console.error(`[tier-update] ${status} ${message}`, details ?? "");
  return jsonResponse({ success: false, error: message, ...(details ?? {}) }, status);
}

type PlayerBlob = {
  ign: string;
  userId?: string;
  guildId?: string;
  tiers: Record<string, { tier: string; updatedAt: string }>;
  createdAt: string;
};

export default async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: RESPONSE_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonError("Method not allowed — use POST", 405);
  }

  /* ── Auth ───────────────────────────────────────────────── */
  const botSecret = process.env.BOT_SECRET;
  if (!botSecret) {
    return jsonError("Server misconfiguration: BOT_SECRET not set", 500);
  }

  const secret = req.headers.get("x-bot-secret");
  if (!secret) {
    return jsonError("Missing X-Bot-Secret header", 401);
  }
  if (secret !== botSecret) {
    return jsonError("Invalid X-Bot-Secret", 401);
  }

  /* ── Parse body ─────────────────────────────────────────── */
  let body: {
    action?: unknown;
    ign?: unknown;
    tier?: unknown;
    gamemode?: unknown;
    userId?: unknown;
    guildId?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }

  const { ign, tier, gamemode, userId, guildId } = body;

  /* ── Resolve action (default UPDATE for backward compat) ── */
  const rawAction = body.action;
  const action: string =
    rawAction === undefined
      ? "UPDATE"
      : typeof rawAction === "string"
      ? rawAction.trim().toUpperCase()
      : "";

  if (!VALID_ACTIONS.has(action)) {
    return jsonError("Invalid action — must be ADD, UPDATE, or REMOVE", 400, {
      received: rawAction,
      valid: [...VALID_ACTIONS],
    });
  }

  /* ── Validate common fields ─────────────────────────────── */
  if (!ign || typeof ign !== "string" || ign.trim() === "") {
    return jsonError("Missing or invalid field: ign", 400, { received: { ign } });
  }
  if (!gamemode || typeof gamemode !== "string" || gamemode.trim() === "") {
    return jsonError("Missing or invalid field: gamemode", 400, { received: { gamemode } });
  }

  /* ── Validate tier for ADD / UPDATE ─────────────────────── */
  let tierUpper = "";
  if (action === "ADD" || action === "UPDATE") {
    if (!tier || typeof tier !== "string" || tier.trim() === "") {
      return jsonError("Missing or invalid field: tier (required for ADD and UPDATE)", 400, {
        received: { tier },
      });
    }
    tierUpper = tier.trim().toUpperCase();
    if (!VALID_TIERS.has(tierUpper)) {
      return jsonError(
        `Invalid tier "${tier}". Must be one of: ${[...VALID_TIERS].join(", ")}`,
        400,
        { received: tier, valid: [...VALID_TIERS] }
      );
    }
  }

  const ignClean = ign.trim();
  const gmClean = gamemode.trim().toLowerCase();
  const playerKey = ignClean.toLowerCase();
  const now = new Date().toISOString();

  const playerStore = getStore("players");
  const logStore = getStore("logs");

  /* ── Load existing player blob ──────────────────────────── */
  const existing: PlayerBlob = (await playerStore.get(playerKey, { type: "json" }) as PlayerBlob | null) ?? {
    ign: ignClean,
    tiers: {},
    createdAt: now,
  };

  /* ── Action handlers ────────────────────────────────────── */
  if (action === "ADD" || action === "UPDATE") {
    /* Preserve existing values; only overwrite what's provided */
    existing.ign = ignClean;
    if (userId && typeof userId === "string") existing.userId = userId;
    if (guildId && typeof guildId === "string") existing.guildId = guildId;
    if (!existing.tiers) existing.tiers = {};

    existing.tiers[gmClean] = { tier: tierUpper, updatedAt: now };
    await playerStore.setJSON(playerKey, existing);

    /* Log */
    await logStore.setJSON(`${Date.now()}-${playerKey}-${gmClean}`, {
      ign: ignClean,
      action,
      tier: tierUpper,
      gamemode: gmClean,
      timestamp: now,
    });

    console.log(`[tier-update] ${action} — ${ignClean} → ${tierUpper} in ${gmClean}`);

    return jsonResponse({
      success: true,
      action,
      ign: ignClean,
      tier: tierUpper,
      gamemode: gmClean,
      updatedAt: now,
      gamemodesRanked: Object.keys(existing.tiers).length,
    });
  }

  /* action === "REMOVE" */
  if (!existing.tiers || !(gmClean in existing.tiers)) {
    return jsonError(
      `Player "${ignClean}" has no tier in gamemode "${gmClean}"`,
      404,
      { ign: ignClean, gamemode: gmClean }
    );
  }

  delete existing.tiers[gmClean];

  const remainingGamemodes = Object.keys(existing.tiers).length;

  if (remainingGamemodes === 0) {
    /* No tiers left — remove player from leaderboard entirely */
    await playerStore.delete(playerKey);
    console.log(`[tier-update] REMOVE — deleted player blob for ${ignClean} (no tiers left)`);
  } else {
    await playerStore.setJSON(playerKey, existing);
    console.log(`[tier-update] REMOVE — removed ${gmClean} from ${ignClean} (${remainingGamemodes} gamemodes remaining)`);
  }

  /* Log the removal */
  await logStore.setJSON(`${Date.now()}-${playerKey}-${gmClean}-remove`, {
    ign: ignClean,
    action: "REMOVE",
    gamemode: gmClean,
    timestamp: now,
  });

  return jsonResponse({
    success: true,
    action: "REMOVE",
    ign: ignClean,
    gamemode: gmClean,
    removedAt: now,
    gamemodesRanked: remainingGamemodes,
    playerDeleted: remainingGamemodes === 0,
  });
};

export const config: Config = { path: "/api/tier-update" };
