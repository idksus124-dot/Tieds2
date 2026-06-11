import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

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
        const scored = tierEntries.map(([gm, v]) => ({
          gm,
          tier: v.tier,
          tierColor: TIER_COLOR[v.tier] ?? null,
          score: TIER_SCORE[v.tier] ?? 0,
          updatedAt: v.updatedAt,
        }));
        const rankedScored = scored.filter(e => e.score > 0);
        const bestScore = rankedScored.length > 0 ? Math.max(...rankedScored.map(e => e.score)) : 0;
        const totalScore = rankedScored.reduce((sum, e) => sum + e.score, 0);
        const bestEntry = scored.find(e => e.score === bestScore);

        return {
          ign: p.ign,
          userId: p.userId ?? null,
          guildId: p.guildId ?? null,
          tiers: Object.fromEntries(
            tierEntries.map(([gm, v]) => [
              gm,
              { tier: v.tier, tierColor: TIER_COLOR[v.tier] ?? null, updatedAt: v.updatedAt },
            ])
          ),
          bestTier: bestEntry?.tier ?? null,
          bestTierColor: bestEntry ? (TIER_COLOR[bestEntry.tier] ?? null) : null,
          bestScore,
          totalScore,
          rankedGamemodes: rankedScored.length,
        };
      })
      /* Sort: best single tier → total score across all modes → most modes → alpha */
      .sort((a, b) =>
        b.bestScore - a.bestScore ||
        b.totalScore - a.totalScore ||
        b.rankedGamemodes - a.rankedGamemodes ||
        a.ign.localeCompare(b.ign)
      )
      .map((p, i) => ({ ...p, rank: i + 1 }));

    return new Response(JSON.stringify(result), { headers });
  } catch (err) {
    console.error("[leaderboard] Error:", err);
    return new Response(JSON.stringify([]), { headers });
  }
};

export const config: Config = { path: "/api/leaderboard" };
