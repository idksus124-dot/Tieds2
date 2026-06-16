import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TierBadge } from "@/components/ui/tier-badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { GamemodeIcon, trophyImg } from "@/lib/gamemode-icons";
import { fetchTierResults, deduplicateResults, abbreviateRank, RANK_SCORE, normalizeGamemode } from "@/lib/tierlist-api";
import { fetchLeaderboard, GAMEMODES, TIER_SCORE, type LeaderboardPlayer } from "@/lib/api";
import { Link } from "wouter";

/* ── Constants ───────────────────────────────────────────── */
const REGION_ABBR: Record<string, string> = {
  "Asia": "AS", "North America": "NA", "Europe": "EU",
  "Oceania": "OC", "South America": "SA",
};

const REGION_CLS: Record<string, string> = {
  NA: "text-red-400 border-red-500/50 bg-red-500/10",
  EU: "text-blue-400 border-blue-500/50 bg-blue-500/10",
  AS: "text-yellow-400 border-yellow-500/50 bg-yellow-500/10",
  OC: "text-green-400 border-green-500/50 bg-green-500/10",
  SA: "text-orange-400 border-orange-500/50 bg-orange-500/10",
};

const TIER_NUM_STYLE: Record<number, { header: string; border: string; trophy: string }> = {
  1: { header: "text-yellow-400",  border: "border-yellow-500/30",  trophy: "#facc15" },
  2: { header: "text-slate-300",   border: "border-slate-400/30",   trophy: "#94a3b8" },
  3: { header: "text-orange-400",  border: "border-orange-500/30",  trophy: "#fb923c" },
  4: { header: "text-emerald-400", border: "border-emerald-500/30", trophy: "#34d399" },
  5: { header: "text-blue-400",    border: "border-blue-500/30",    trophy: "#60a5fa" },
};

/* ── Types ───────────────────────────────────────────────── */
type OverallEntry = {
  rank: number;
  ign: string;
  region: string | null;
  overallScore: number;
  rankedGamemodes: number;
  tiers: Record<string, { tier: string; tierColor: string | null }>;
  source: "bot" | "external";
  oldestTimestamp: number;
};

type GmEntry = {
  rank: number;
  ign: string;
  tier: string | null;
  tierColor: string | null;
  region: string | null;
  timestamp: number;
};

/* ── Helpers ─────────────────────────────────────────────── */
function tierNumber(tierName: string | null): number {
  if (!tierName) return 5;
  if (tierName.includes("1")) return 1;
  if (tierName.includes("2")) return 2;
  if (tierName.includes("3")) return 3;
  if (tierName.includes("4")) return 4;
  return 5;
}

function RegionBadge({ region }: { region: string | null }) {
  if (!region) return null;
  return (
    <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${REGION_CLS[region] ?? "bg-white/10 text-white border-white/20"}`}>
      {region}
    </span>
  );
}

function RankBadge({ rank }: { rank: number }) {
  const base = "text-3xl font-black tabular-nums";
  if (rank === 1) return <span className={base} style={{ color: "#FFD700", textShadow: "0 0 12px rgba(255,215,0,0.6)" }}>{rank}.</span>;
  if (rank === 2) return <span className={base} style={{ color: "#C0C0C0", textShadow: "0 0 10px rgba(192,192,192,0.5)" }}>{rank}.</span>;
  if (rank === 3) return <span className={base} style={{ color: "#CD7F32", textShadow: "0 0 10px rgba(205,127,50,0.5)" }}>{rank}.</span>;
  return <span className={`${base} text-muted-foreground/50`}>{rank}.</span>;
}

const RANK_CARD_STYLE: Record<number, { style: React.CSSProperties; className: string; diagonalColor: string }> = {
  1: {
    style: { borderColor: "rgba(255,215,0,0.85)", boxShadow: "0 0 32px rgba(255,215,0,0.28), inset 0 1px 0 rgba(255,255,255,0.12)" },
    className: "border bg-card",
    diagonalColor: "linear-gradient(to bottom, rgba(218,178,0,0.92), rgba(180,142,0,0.86))",
  },
  2: {
    style: { borderColor: "rgba(192,192,192,0.80)", boxShadow: "0 0 28px rgba(192,192,192,0.18), inset 0 1px 0 rgba(255,255,255,0.12)" },
    className: "border bg-card",
    diagonalColor: "linear-gradient(to bottom, rgba(130,150,162,0.90), rgba(100,120,135,0.84))",
  },
  3: {
    style: { borderColor: "rgba(205,127,50,0.80)", boxShadow: "0 0 24px rgba(205,127,50,0.20), inset 0 1px 0 rgba(255,255,255,0.10)" },
    className: "border bg-card",
    diagonalColor: "linear-gradient(to bottom, rgba(172,98,28,0.90), rgba(140,76,14,0.84))",
  },
};

/* ── Overall player card ─────────────────────────────────── */
function PlayerCard({ player }: { player: OverallEntry }) {
  const medal = RANK_CARD_STYLE[player.rank];
  const tierEntries = Object.entries(player.tiers).filter(([, v]) => v.tier);

  return (
    <Link href={`/players/${player.ign}`}>
      <div
        className={`relative flex rounded-xl overflow-hidden transition-all hover:border-primary/40 cursor-pointer ${
          medal ? medal.className : "border bg-card border-border/40"
        }`}
        style={medal?.style}
      >
        {medal && (
          <div className="pointer-events-none absolute inset-0 z-0" style={{ background: medal.diagonalColor, clipPath: "polygon(0 0, 50% 0, 40% 100%, 0 100%)" }} />
        )}
        {medal && (
          <div className="pointer-events-none absolute inset-0 z-0" style={{
            background: "linear-gradient(105deg, transparent 28%, rgba(255,255,255,0.06) 47%, rgba(255,255,255,0.12) 50%, rgba(255,255,255,0.06) 53%, transparent 72%)",
            clipPath: "polygon(0 0, 50% 0, 40% 100%, 0 100%)",
          }} />
        )}

        {/* Left — rank + skin */}
        <div className="flex flex-col items-center justify-center gap-2 px-4 py-4 min-w-[88px] flex-shrink-0 relative z-10">
          <RankBadge rank={player.rank} />
          <img
            src={`https://mc-heads.net/body/${player.ign}/80`}
            alt={player.ign}
            className="h-20 w-auto object-contain"
            onError={e => { (e.target as HTMLImageElement).src = `https://mc-heads.net/avatar/${player.ign}/64`; }}
          />
        </div>

        {/* Right — info + tiers */}
        <div className="flex-1 px-5 py-4 min-w-0 relative z-10">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-black text-lg text-white leading-tight truncate">{player.ign}</span>
            <RegionBadge region={player.region} />
          </div>
          <p className="text-[11px] text-muted-foreground/50 mt-0.5">
            {player.rankedGamemodes} mode{player.rankedGamemodes !== 1 ? "s" : ""} ranked
          </p>

          {tierEntries.length > 0 && (
            <div className="mt-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground/40 mb-2">Tiers</p>
              <div className="flex flex-wrap gap-3">
                {GAMEMODES.map(gm => {
                  const entry = player.tiers[gm.id];
                  if (!entry?.tier) return null;
                  return (
                    <div key={gm.id} className="flex flex-col items-center gap-1">
                      <div className="w-9 h-9 rounded-full bg-black/60 border border-white/10 flex items-center justify-center">
                        <GamemodeIcon name={gm.name} size={22} />
                      </div>
                      <TierBadge tierName={entry.tier} tierColor={entry.tierColor} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

/* ── Per-gamemode tier column ────────────────────────────── */
function TierColumn({ tierNum, entries }: { tierNum: number; entries: GmEntry[] }) {
  const style = TIER_NUM_STYLE[tierNum] ?? TIER_NUM_STYLE[5];
  return (
    <div className={`flex-shrink-0 w-[180px] rounded-xl border ${style.border} bg-card/60 overflow-hidden`}>
      <div className={`px-4 py-3 border-b ${style.border} bg-black/20`}>
        <div className="flex items-center gap-2">
          <img src={trophyImg} alt="Tier" className="w-5 h-5 object-contain opacity-80" style={{ filter: `drop-shadow(0 0 4px ${style.trophy})` }} />
          <span className={`font-black text-sm ${style.header}`}>Tier {tierNum}</span>
        </div>
      </div>
      <div className="divide-y divide-white/[0.04]">
        {entries.map(entry => {
          const isHT = entry.tier?.startsWith("HT") ?? false;
          const isLT = entry.tier?.startsWith("LT") ?? false;
          return (
            <Link key={entry.ign} href={`/players/${entry.ign}`}>
              <div className={`flex items-center gap-2 px-3 py-2 hover:bg-white/[0.03] transition-colors border-l-2 cursor-pointer
                ${isHT ? "border-green-500/60" : isLT ? "border-red-500/60" : "border-transparent"}`}>
                <img
                  src={`https://mc-heads.net/avatar/${entry.ign}/20`}
                  alt={entry.ign}
                  className="w-5 h-5 rounded flex-shrink-0"
                  onError={e => { (e.target as HTMLImageElement).src = "https://mc-heads.net/avatar/steve/20"; }}
                />
                <span className={`text-[13px] font-semibold flex-1 min-w-0 break-words
                  ${isHT ? "text-green-300" : isLT ? "text-red-300" : "text-white/85"}`}>
                  {entry.ign}
                </span>
                {entry.tier && (
                  <span className={`text-[9px] font-black flex-shrink-0 px-1 py-0.5 rounded
                    ${isHT ? "text-green-400 bg-green-500/10" : isLT ? "text-red-400 bg-red-500/10" : "text-white/40"}`}>
                    {entry.tier}
                  </span>
                )}
                {entry.region && <RegionBadge region={entry.region} />}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ── Main page ───────────────────────────────────────────── */
export default function Leaderboard() {
  const [view, setView] = useState<string>("overall");
  const [search, setSearch] = useState("");

  /* Bot data from Netlify Blobs */
  const { data: botPlayers = [], isLoading: botLoading } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: fetchLeaderboard,
    refetchInterval: 30_000,
  });

  /* External tierlist API — supplementary data */
  const { data: rawTierlist = [] } = useQuery({
    queryKey: ["tierlist-external"],
    queryFn: fetchTierResults,
    refetchInterval: 10_000,
    staleTime: 9_000,
  });

  /* ── Build overall tab ────────────────────────────────── */
  const botOverall: OverallEntry[] = botPlayers.map(p => ({
    rank: p.rank,
    ign: p.ign,
    region: null,
    overallScore: p.bestScore,
    rankedGamemodes: p.rankedGamemodes,
    tiers: Object.fromEntries(Object.entries(p.tiers).map(([gm, v]) => [gm, { tier: v.tier, tierColor: v.tierColor }])),
    source: "bot" as const,
    oldestTimestamp: Object.values(p.tiers).reduce(
      (min, t) => Math.min(min, new Date(t.updatedAt).getTime()),
      Infinity
    ),
  }));

  const botIgns = new Set(botPlayers.map(p => p.ign.toLowerCase()));

  const externalOverall: OverallEntry[] = (() => {
    const deduped = deduplicateResults(rawTierlist);
    const byPlayer = new Map<string, typeof deduped>();
    for (const r of deduped) {
      const key = r.username.toLowerCase();
      if (botIgns.has(key)) continue;
      if (!byPlayer.has(key)) byPlayer.set(key, []);
      byPlayer.get(key)!.push(r);
    }
    return Array.from(byPlayer.values())
      .map(results => {
        const first = results[0];
        const ranked = results.filter(r => (RANK_SCORE[r.rankEarned] ?? 0) > 0);
        const bestScore = ranked.length > 0 ? Math.max(...ranked.map(r => RANK_SCORE[r.rankEarned]!)) : 0;
        const tiers: Record<string, { tier: string; tierColor: string | null }> = {};
        for (const r of ranked) {
          const slug = normalizeGamemode(r.gamemode);
          tiers[slug] = { tier: abbreviateRank(r.rankEarned), tierColor: null };
        }
        const oldestTimestamp = results.reduce(
          (min, r) => Math.min(min, new Date(r.timestamp).getTime()),
          Infinity
        );
        return {
          rank: 0,
          ign: first.username,
          region: REGION_ABBR[first.region] ?? first.region ?? null,
          overallScore: bestScore,
          rankedGamemodes: ranked.length,
          tiers,
          source: "external" as const,
          oldestTimestamp,
        };
      })
      .filter(p => p.overallScore > 0);
  })();

  const mergedOverall = [...botOverall, ...externalOverall]
    .sort((a, b) => b.overallScore - a.overallScore || a.oldestTimestamp - b.oldestTimestamp)
    .map((p, i) => ({ ...p, rank: i + 1 }))
    .filter(p => !search || p.ign.toLowerCase().includes(search.toLowerCase()));

  /* ── Build per-gamemode tab ───────────────────────────── */
  const currentGmSlug = view !== "overall" ? view : "";
  const currentGm = GAMEMODES.find(g => g.id === currentGmSlug);

  const botGmEntries: GmEntry[] = view !== "overall"
    ? botPlayers
        .filter(p => p.tiers[currentGmSlug])
        .sort((a, b) => {
          const scoreB = TIER_SCORE[b.tiers[currentGmSlug]?.tier ?? ""] ?? 0;
          const scoreA = TIER_SCORE[a.tiers[currentGmSlug]?.tier ?? ""] ?? 0;
          if (scoreB !== scoreA) return scoreB - scoreA;
          const tsA = new Date(a.tiers[currentGmSlug]?.updatedAt ?? 0).getTime();
          const tsB = new Date(b.tiers[currentGmSlug]?.updatedAt ?? 0).getTime();
          return tsA - tsB;
        })
        .map((p, i) => ({
          rank: i + 1,
          ign: p.ign,
          tier: p.tiers[currentGmSlug]?.tier ?? null,
          tierColor: p.tiers[currentGmSlug]?.tierColor ?? null,
          region: null,
          timestamp: new Date(p.tiers[currentGmSlug]?.updatedAt ?? 0).getTime(),
        }))
    : [];

  const botGmIgns = new Set(botGmEntries.map(e => e.ign.toLowerCase()));

  const externalGmEntries: GmEntry[] = view !== "overall"
    ? deduplicateResults(rawTierlist)
        .filter(r => normalizeGamemode(r.gamemode) === currentGmSlug
          && (RANK_SCORE[r.rankEarned] ?? 0) > 0
          && !botGmIgns.has(r.username.toLowerCase()))
        .sort((a, b) => {
          const scoreB = RANK_SCORE[b.rankEarned] ?? 0;
          const scoreA = RANK_SCORE[a.rankEarned] ?? 0;
          if (scoreB !== scoreA) return scoreB - scoreA;
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        })
        .map((r, i) => ({
          rank: botGmEntries.length + i + 1,
          ign: r.username,
          tier: abbreviateRank(r.rankEarned),
          tierColor: null,
          region: REGION_ABBR[r.region] ?? r.region ?? null,
          timestamp: new Date(r.timestamp).getTime(),
        }))
    : [];

  const allGmEntries = [...botGmEntries, ...externalGmEntries]
    .filter(e => !search || e.ign.toLowerCase().includes(search.toLowerCase()));

  const gmByTierNum: Record<number, GmEntry[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (const e of allGmEntries) {
    const num = tierNumber(e.tier);
    gmByTierNum[num].push(e);
  }

  const isLoading = botLoading;

  const tabs = [
    { id: "overall", label: "Overall" },
    ...GAMEMODES.map(g => ({ id: g.id, label: g.name })),
  ];

  return (
    <div className="flex-1 flex flex-col items-center py-8">
      <div className="w-full max-w-screen-xl px-4 flex flex-col gap-0">

        {/* Header */}
        <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">Leaderboard</h1>
            <p className="text-xs text-muted-foreground mt-1">
              {mergedOverall.length > 0 ? `${mergedOverall.length} ranked players` : "Bot-powered tier rankings"}
            </p>
          </div>
          <div className="relative w-52 flex-shrink-0">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search players..."
              className="pl-8 h-8 text-xs bg-card border-border/50 text-white"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 flex-wrap mb-4">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setView(tab.id); setSearch(""); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg transition-all
                ${view === tab.id
                  ? "bg-primary/20 text-white border border-primary/40 shadow-[0_0_12px_rgba(139,92,246,0.2)]"
                  : "text-muted-foreground hover:text-white hover:bg-white/5 border border-transparent"
                }`}
            >
              <GamemodeIcon name={tab.id === "overall" ? "Overall" : tab.label} size={14} />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={view}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="border border-border/60 bg-card rounded-xl overflow-hidden"
          >
            {isLoading ? (
              <div className="p-4 space-y-3">
                {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24 bg-white/4 rounded-xl" />)}
              </div>
            ) : view === "overall" ? (
              /* ── Overall grid ── */
              <div className="p-4 flex flex-col gap-3">
                {mergedOverall.length > 0 ? (
                  mergedOverall.map(player => (
                    <motion.div
                      key={player.ign}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <PlayerCard player={player} />
                    </motion.div>
                  ))
                ) : (
                  <div className="py-16 text-center text-muted-foreground text-sm">
                    No players ranked yet. The bot will populate rankings automatically.
                  </div>
                )}
              </div>
            ) : (
              /* ── Per-gamemode columns ── */
              <div className="p-4">
                {currentGm && (
                  <div className="flex items-center gap-2 mb-4">
                    <GamemodeIcon name={currentGm.name} size={20} />
                    <h2 className="font-black text-white text-base">{currentGm.name}</h2>
                    <span className="text-xs text-muted-foreground">— {allGmEntries.length} ranked</span>
                  </div>
                )}
                {allGmEntries.length > 0 ? (
                  <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4" style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(139,92,246,0.3) transparent" }}>
                    {[1, 2, 3, 4, 5].map(n =>
                      gmByTierNum[n].length > 0 ? (
                        <TierColumn key={n} tierNum={n} entries={gmByTierNum[n]} />
                      ) : null
                    )}
                  </div>
                ) : (
                  <div className="py-16 text-center text-muted-foreground text-sm">
                    No players ranked in this gamemode yet.
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
