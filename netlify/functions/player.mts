import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

/* ── Tier scoring: HT1 > LT1 > HT2 > LT2 > HT3 > LT3 > HT4 > LT4 > HT5 > LT5 ── */
const TIER_SCORE: Record<string, number> = {
  HT1: 10, LT1: 9,
  HT2: 8,  LT2: 7,
  HT3: 6,  LT3: 5,
  HT4: 4,  LT4: 3,
  HT5: 2,  LT5: 1,
};

const TIER_COLOR: Record<string, string> = {
  HT1: "#f59e0b", HT2: "#e879f9", HT3: "#818cf8", HT4: "#34d399", HT5: "#94a3b8",
  LT1: "#fbbf24", LT2: "#c084fc", LT3: "#60a5fa", LT4: "#86efac", LT5: "#6b7280",
};

const GM_DISPLAY: Record<string, string> = {
  sword: "Sword", axe: "Axe", smp: "SMP", crystal: "Crystal",
  uhc: "UHC", diapot: "DiaPot", nethpot: "NethPot", mace: "Mace",
};

export default async (_req: Request, context: Context) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  const { ign } = context.params;

  if (!ign) {
    return new Response(JSON.stringify({ success: false, error: "IGN is required" }), { status: 400, headers });
  }

  try {
    const store = getStore("players");
    const data = await store.get(ign.toLowerCase(), { type: "json" }) as any;

    if (!data) {
      return new Response(
        JSON.stringify({ success: false, error: `Player "${ign}" not found` }),
        { status: 404, headers }
      );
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

    const best = ratings[0] ?? null;

    return new Response(
      JSON.stringify({
        success: true,
        ign: data.ign,
        userId: data.userId ?? null,
        guildId: data.guildId ?? null,
        createdAt: data.createdAt ?? null,
        ratings,
        bestTier: best?.tier ?? null,
        bestTierColor: best?.tierColor ?? null,
        bestScore: best?.score ?? 0,
        rankedGamemodes: ratings.length,
      }),
      { headers }
    );
  } catch (err) {
    console.error(`[player] Error fetching ${ign}:`, err);
    return new Response(JSON.stringify({ success: false, error: "Internal server error" }), { status: 500, headers });
  }
};

export const config: Config = { path: "/api/player/:ign" };
