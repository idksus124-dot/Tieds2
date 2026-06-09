import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

const VALID_TIERS = new Set(["HT1", "LT1", "HT2", "LT2", "HT3", "LT3", "HT4", "LT4", "HT5", "LT5"]);

export default async (req: Request) => {
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type, X-Bot-Secret" } });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  const secret = req.headers.get("x-bot-secret");
  const botSecret = process.env.BOT_SECRET;

  if (!botSecret || !secret || secret !== botSecret) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers });
  }

  let body: { ign: string; tier: string; gamemode: string; userId?: string; guildId?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400, headers });
  }

  const { ign, tier, gamemode, userId, guildId } = body;

  if (!ign || !tier || !gamemode) {
    return new Response(JSON.stringify({ error: "Missing required fields: ign, tier, gamemode" }), { status: 400, headers });
  }

  if (!VALID_TIERS.has(tier)) {
    return new Response(
      JSON.stringify({ error: `Invalid tier "${tier}". Must be one of: ${[...VALID_TIERS].join(", ")}` }),
      { status: 400, headers }
    );
  }

  const store = getStore("players");
  const key = ign.toLowerCase();

  const existing = (await store.get(key, { type: "json" }) as any) ?? { ign, tiers: {} };

  existing.ign = ign;
  if (userId) existing.userId = userId;
  if (guildId) existing.guildId = guildId;
  if (!existing.tiers) existing.tiers = {};
  existing.tiers[gamemode.toLowerCase()] = { tier, updatedAt: new Date().toISOString() };

  await store.setJSON(key, existing);

  return new Response(
    JSON.stringify({ ok: true, ign, tier, gamemode: gamemode.toLowerCase(), updatedAt: existing.tiers[gamemode.toLowerCase()].updatedAt }),
    { status: 200, headers }
  );
};

export const config: Config = { path: "/api/tier-update" };
