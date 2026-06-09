import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

const TIER_SCORE: Record<string, number> = {
  HT1: 10, LT1: 9, HT2: 8, LT2: 7, HT3: 6, LT3: 5, HT4: 4, LT4: 3, HT5: 2, LT5: 1,
};

const TIER_COLOR: Record<string, string> = {
  HT1: "#f59e0b", LT1: "#fbbf24",
  HT2: "#e879f9", LT2: "#c084fc",
  HT3: "#818cf8", LT3: "#60a5fa",
  HT4: "#34d399", LT4: "#86efac",
  HT5: "#94a3b8", LT5: "#6b7280",
};

const GM_DISPLAY: Record<string, string> = {
  sword: "Sword", axe: "Axe", smp: "SMP", crystal: "Crystal",
  uhc: "UHC", diapot: "DiaPot", nethpot: "NethPot", mace: "Mace",
};

const ACHIEVEMENT_TIER_SCORE: Record<string, number> = TIER_SCORE;

export default async (req: Request, context: Context) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  const { ign } = context.params;

  if (!ign) {
    return new Response(JSON.stringify({ error: "IGN required" }), { status: 400, headers });
  }

  try {
    const store = getStore("players");
    const data = await store.get(ign.toLowerCase(), { type: "json" }) as any;

    if (!data) {
      return new Response(JSON.stringify({ error: "Player not found" }), { status: 404, headers });
    }

    const tierEntries = Object.entries(data.tiers ?? {}) as [string, { tier: string; updatedAt: string }][];
    const ratings = tierEntries
      .map(([gm, v]) => ({
        gamemode: gm,
        gamemodeName: GM_DISPLAY[gm] ?? gm,
        tier: v.tier,
        tierColor: TIER_COLOR[v.tier] ?? null,
        score: TIER_SCORE[v.tier] ?? 0,
        updatedAt: v.updatedAt,
      }))
      .sort((a, b) => b.score - a.score);

    const bestRating = ratings[0] ?? null;
    const bestScore = bestRating?.score ?? 0;

    return new Response(JSON.stringify({
      ign: data.ign,
      userId: data.userId ?? null,
      guildId: data.guildId ?? null,
      ratings,
      bestTier: bestRating?.tier ?? null,
      bestTierColor: bestRating?.tierColor ?? null,
      bestScore,
      rankedGamemodes: ratings.length,
    }), { headers });
  } catch (err) {
    console.error("Player fetch error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), { status: 500, headers });
  }
};

export const config: Config = { path: "/api/player/:ign" };
