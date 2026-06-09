import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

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

export default async () => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=30",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const store = getStore("players");
    const { blobs } = await store.list();

    const players = await Promise.all(
      blobs.map(async (b) => {
        try {
          return await store.get(b.key, { type: "json" });
        } catch {
          return null;
        }
      })
    );

    const result = (players.filter(Boolean) as any[])
      .map((p) => {
        const tierEntries = Object.entries(p.tiers ?? {}) as [string, { tier: string; updatedAt: string }][];
        const scoredEntries = tierEntries.map(([gm, v]) => ({
          gm,
          tier: v.tier,
          tierColor: TIER_COLOR[v.tier] ?? null,
          score: TIER_SCORE[v.tier] ?? 0,
          updatedAt: v.updatedAt,
        }));
        const bestScore = scoredEntries.length > 0 ? Math.max(...scoredEntries.map(e => e.score)) : 0;
        const bestEntry = scoredEntries.find(e => e.score === bestScore);

        return {
          ign: p.ign,
          userId: p.userId ?? null,
          guildId: p.guildId ?? null,
          tiers: Object.fromEntries(
            tierEntries.map(([gm, v]) => [gm, { tier: v.tier, tierColor: TIER_COLOR[v.tier] ?? null, updatedAt: v.updatedAt }])
          ),
          bestTier: bestEntry?.tier ?? null,
          bestTierColor: bestEntry ? (TIER_COLOR[bestEntry.tier] ?? null) : null,
          bestScore,
          rankedGamemodes: scoredEntries.filter(e => e.score > 0).length,
        };
      })
      .sort((a, b) => b.bestScore - a.bestScore)
      .map((p, i) => ({ ...p, rank: i + 1 }));

    return new Response(JSON.stringify(result), { headers });
  } catch (err) {
    console.error("Leaderboard error:", err);
    return new Response(JSON.stringify([]), { headers });
  }
};

export const config: Config = { path: "/api/leaderboard" };
