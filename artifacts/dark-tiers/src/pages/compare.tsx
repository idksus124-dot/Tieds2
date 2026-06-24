import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { TierBadge } from "@/components/ui/tier-badge";
import { Search, X, ArrowLeftRight, Users, Swords } from "lucide-react";
import { Link } from "wouter";
import {
  fetchTierResults,
  deduplicateResults,
  abbreviateRank,
  RANK_SCORE,
  normalizeGamemode,
  type TierResult,
} from "@/lib/tierlist-api";
import { GAMEMODES } from "@/lib/api";
import { GamemodeIcon } from "@/lib/gamemode-icons";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* ─── Types ──────────────────────────────────────────────────────────────── */
type PlayerEntry = {
  ign: string;
  region: string;
  tiers: Record<string, { tier: string; score: number }>;
  bestTier: string | null;
  bestScore: number;
  averageScore: number;
  rankedGamemodes: number;
};

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function mcHead(ign: string, size = 36) {
  return `https://mc-heads.net/avatar/${ign}/${size}`;
}

function buildPlayerMap(results: TierResult[]): Map<string, PlayerEntry> {
  const deduped = deduplicateResults(results);
  const map = new Map<string, PlayerEntry>();

  for (const r of deduped) {
    const key = r.username.toLowerCase();
    const tier = abbreviateRank(r.rankEarned);
    const score = RANK_SCORE[r.rankEarned] ?? 0;
    const slug = normalizeGamemode(r.gamemode);
    if (score === 0) continue;

    if (!map.has(key)) {
      map.set(key, {
        ign: r.username,
        region: r.region ?? "",
        tiers: {},
        bestTier: null,
        bestScore: 0,
        averageScore: 0,
        rankedGamemodes: 0,
      });
    }
    const entry = map.get(key)!;
    entry.tiers[slug] = { tier, score };
    if (score > entry.bestScore) {
      entry.bestScore = score;
      entry.bestTier = tier;
    }
    entry.rankedGamemodes = Object.keys(entry.tiers).length;
  }

  for (const entry of map.values()) {
    const scores = Object.values(entry.tiers).map(t => t.score).filter(s => s > 0);
    entry.averageScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  }

  return map;
}

const REGION_CLS: Record<string, string> = {
  "North America": "text-red-400 border-red-500/40 bg-red-500/10",
  "Europe":        "text-blue-400 border-blue-500/40 bg-blue-500/10",
  "Asia":          "text-yellow-400 border-yellow-500/40 bg-yellow-500/10",
  "Oceania":       "text-green-400 border-green-500/40 bg-green-500/10",
  "South America": "text-orange-400 border-orange-500/40 bg-orange-500/10",
  NA: "text-red-400 border-red-500/40 bg-red-500/10",
  EU: "text-blue-400 border-blue-500/40 bg-blue-500/10",
  AS: "text-yellow-400 border-yellow-500/40 bg-yellow-500/10",
  OC: "text-green-400 border-green-500/40 bg-green-500/10",
  SA: "text-orange-400 border-orange-500/40 bg-orange-500/10",
};

/* ─── Tier comparison row ────────────────────────────────────────────────── */
function TierRow({
  gmId,
  gmName,
  left,
  right,
}: {
  gmId: string;
  gmName: string;
  left: { tier: string; score: number } | undefined;
  right: { tier: string; score: number } | undefined;
}) {
  if (!left && !right) return null;
  const lScore = left?.score ?? 0;
  const rScore = right?.score ?? 0;
  const winner = lScore > rScore ? "left" : rScore > lScore ? "right" : "tie";

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-3 border-b border-white/5 last:border-0">
      <div className={`flex justify-end ${winner === "left" ? "opacity-100" : "opacity-50"}`}>
        {left ? (
          <TierBadge tierName={left.tier} tierColor={null} />
        ) : (
          <span className="text-[11px] text-muted-foreground/40">—</span>
        )}
        {winner === "left" && <span className="ml-1 text-[10px] text-primary self-center">▲</span>}
      </div>

      <div className="flex items-center gap-1.5 text-center min-w-[80px] justify-center">
        <GamemodeIcon name={gmName} size={13} />
        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/50">{gmName}</span>
      </div>

      <div className={`flex items-center ${winner === "right" ? "opacity-100" : "opacity-50"}`}>
        {winner === "right" && <span className="mr-1 text-[10px] text-violet-300 self-center">▲</span>}
        {right ? (
          <TierBadge tierName={right.tier} tierColor={null} />
        ) : (
          <span className="text-[11px] text-muted-foreground/40">—</span>
        )}
      </div>
    </div>
  );
}

/* ─── Player picker ──────────────────────────────────────────────────────── */
function PlayerPicker({
  label,
  selected,
  onSelect,
  excludeIgn,
  side,
  playerMap,
}: {
  label: string;
  selected: PlayerEntry | null;
  onSelect: (p: PlayerEntry | null) => void;
  excludeIgn: string | null;
  side: "left" | "right";
  playerMap: Map<string, PlayerEntry>;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const accentCls =
    side === "left"
      ? "border-primary/40 bg-primary/5 focus-within:border-primary/70"
      : "border-violet-400/40 bg-violet-500/5 focus-within:border-violet-400/70";

  const results = query.length >= 1
    ? Array.from(playerMap.values())
        .filter(p =>
          p.ign.toLowerCase().includes(query.toLowerCase()) &&
          p.ign.toLowerCase() !== excludeIgn?.toLowerCase()
        )
        .sort((a, b) => {
          if (b.averageScore !== a.averageScore) return b.averageScore - a.averageScore;
          if (b.rankedGamemodes !== a.rankedGamemodes) return b.rankedGamemodes - a.rankedGamemodes;
          return a.ign.localeCompare(b.ign);
        })
        .slice(0, 15)
    : [];

  if (selected) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${accentCls} transition-colors`}
      >
        <img
          src={mcHead(selected.ign, 36)}
          alt={selected.ign}
          className="w-9 h-9 rounded-lg bg-black flex-shrink-0"
          onError={e => { (e.target as HTMLImageElement).src = mcHead("steve", 36); }}
        />
        <div className="flex-1 min-w-0">
          <div className="font-black text-white text-sm truncate">{selected.ign}</div>
          <div className="text-[10px] text-muted-foreground/50">{selected.rankedGamemodes} mode{selected.rankedGamemodes !== 1 ? "s" : ""} ranked</div>
        </div>
        <button
          onClick={() => onSelect(null)}
          className="w-6 h-6 rounded-md hover:bg-white/10 flex items-center justify-center text-muted-foreground hover:text-white transition-colors flex-shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </motion.div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <div className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border ${accentCls} transition-colors`}>
        <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        <input
          className="flex-1 bg-transparent text-sm text-white placeholder:text-muted-foreground/60 outline-none"
          placeholder={label}
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
        />
      </div>
      <AnimatePresence>
        {open && query.length >= 1 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12 }}
            className="absolute z-50 top-full mt-1.5 left-0 right-0 rounded-xl border border-white/10 bg-[#0e0e14] shadow-2xl overflow-hidden"
          >
            {results.length === 0 ? (
              <div className="px-4 py-3 text-sm text-muted-foreground">No players found</div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-white/5">
                {results.map(p => (
                  <button
                    key={p.ign}
                    onClick={() => { onSelect(p); setOpen(false); setQuery(""); }}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-white/5 transition-colors text-left"
                  >
                    <img
                      src={mcHead(p.ign, 28)}
                      alt={p.ign}
                      className="w-7 h-7 rounded bg-black flex-shrink-0"
                      onError={e => { (e.target as HTMLImageElement).src = mcHead("steve", 28); }}
                    />
                    <span className="font-semibold text-sm text-white truncate">{p.ign}</span>
                    <div className="ml-auto flex items-center gap-1.5 flex-shrink-0">
                      {p.bestTier && <TierBadge tierName={p.bestTier} tierColor={null} />}
                      {p.region && (
                        <span className={`text-[10px] font-black px-1.5 py-0.5 rounded border ${REGION_CLS[p.region] ?? "text-white/40 border-white/10"}`}>
                          {p.region.length > 3 ? p.region.slice(0, 2).toUpperCase() : p.region}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ─── Player banner card ─────────────────────────────────────────────────── */
function PlayerBanner({ player, side }: { player: PlayerEntry; side: "left" | "right" }) {
  const isLeft = side === "left";
  const accent = isLeft
    ? "from-primary/15 to-transparent border-primary/20"
    : "from-violet-500/15 to-transparent border-violet-400/20";

  return (
    <Link href={`/players/${player.ign}`}>
      <div className={`glass-card border rounded-2xl p-5 bg-gradient-to-br ${accent} flex flex-col items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity`}>
        <img
          src={`https://mc-heads.net/body/${player.ign}/80`}
          alt={player.ign}
          className="h-20 w-auto object-contain"
          onError={e => { (e.target as HTMLImageElement).src = mcHead("steve", 80); }}
        />
        <div className="text-center">
          <div className="font-black text-white text-base truncate max-w-[130px]">{player.ign}</div>
          {player.bestTier && <TierBadge tierName={player.bestTier} tierColor={null} />}
          <div className="text-[10px] text-muted-foreground/50 mt-1">
            {player.rankedGamemodes} mode{player.rankedGamemodes !== 1 ? "s" : ""} ranked
          </div>
          <div className="text-[11px] font-black text-primary mt-0.5">
            avg {player.averageScore.toFixed(1)}
          </div>
        </div>
        {player.region && (
          <span className={`text-[10px] font-black px-2 py-0.5 rounded border ${REGION_CLS[player.region] ?? "text-white/40 border-white/10"}`}>
            {player.region}
          </span>
        )}
      </div>
    </Link>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────────── */
export default function Compare() {
  const [p1, setP1] = useState<PlayerEntry | null>(null);
  const [p2, setP2] = useState<PlayerEntry | null>(null);

  const { data: rawTierlist = [], isLoading } = useQuery({
    queryKey: ["tierlist-external"],
    queryFn: fetchTierResults,
    refetchInterval: 10_000,
    staleTime: 9_000,
  });

  const playerMap = buildPlayerMap(rawTierlist);

  const canCompare = !!p1 && !!p2;

  const activeGamemodes = GAMEMODES.filter(gm =>
    p1?.tiers[gm.id] || p2?.tiers[gm.id]
  );

  const p1Wins = activeGamemodes.filter(gm => {
    const l = p1?.tiers[gm.id]?.score ?? 0;
    const r = p2?.tiers[gm.id]?.score ?? 0;
    return l > r;
  }).length;
  const p2Wins = activeGamemodes.filter(gm => {
    const l = p1?.tiers[gm.id]?.score ?? 0;
    const r = p2?.tiers[gm.id]?.score ?? 0;
    return r > l;
  }).length;

  return (
    <div className="min-h-screen text-foreground">
      {/* Header */}
      <div className="border-b border-white/5 bg-black/20">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
            <div className="text-[10px] font-black uppercase tracking-[0.15em] text-primary mb-1">Matchup</div>
            <h1 className="text-3xl font-black text-white flex items-center gap-3">
              <ArrowLeftRight className="w-7 h-7 text-primary" />
              Compare Players
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              Compare tier rankings side by side across all gamemodes.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8 flex flex-col gap-8">

        {/* Picker row */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: EASE }}
          className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center"
        >
          <PlayerPicker
            label="Search player 1..."
            selected={p1}
            onSelect={setP1}
            excludeIgn={p2?.ign ?? null}
            side="left"
            playerMap={playerMap}
          />
          <div className="flex items-center justify-center">
            <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/8 flex items-center justify-center text-muted-foreground">
              <Swords className="w-4 h-4" />
            </div>
          </div>
          <PlayerPicker
            label="Search player 2..."
            selected={p2}
            onSelect={setP2}
            excludeIgn={p1?.ign ?? null}
            side="right"
            playerMap={playerMap}
          />
        </motion.div>

        {isLoading && (
          <div className="text-center py-10 text-sm text-muted-foreground">Loading tier data...</div>
        )}

        {/* Empty state */}
        {!canCompare && !isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="text-center py-20"
          >
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-4">
              <Users className="w-7 h-7 text-primary/60" />
            </div>
            <p className="text-muted-foreground text-sm">
              {!p1 && !p2
                ? "Select two players to start the comparison"
                : "Select a second player to compare"}
            </p>
          </motion.div>
        )}

        {/* Comparison */}
        <AnimatePresence mode="wait">
          {canCompare && (
            <motion.div
              key={`${p1.ign}-${p2.ign}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
              className="flex flex-col gap-6"
            >
              {/* Player banners */}
              <div className="grid grid-cols-2 gap-4">
                <PlayerBanner player={p1} side="left" />
                <PlayerBanner player={p2} side="right" />
              </div>

              {/* Score summary */}
              <div className="glass-card border border-white/8 rounded-2xl p-5 bg-black/20">
                <div className="grid grid-cols-3 items-center gap-4 text-center">
                  <div>
                    <div className={`text-4xl font-black ${p1Wins > p2Wins ? "text-primary" : "text-white/40"}`}>{p1Wins}</div>
                    <div className="text-[10px] text-muted-foreground/50 mt-1 truncate">{p1.ign}</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/50 mb-1">Tier Wins</div>
                    <div className="text-xs text-muted-foreground">{activeGamemodes.length} mode{activeGamemodes.length !== 1 ? "s" : ""}</div>
                    <div className="mt-2 h-1.5 rounded-full bg-white/5 overflow-hidden flex">
                      <div className="h-full bg-primary rounded-l-full transition-all duration-500" style={{ width: `${activeGamemodes.length > 0 ? (p1Wins / activeGamemodes.length) * 100 : 50}%` }} />
                      <div className="h-full bg-violet-500 rounded-r-full transition-all duration-500" style={{ width: `${activeGamemodes.length > 0 ? (p2Wins / activeGamemodes.length) * 100 : 50}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className={`text-4xl font-black ${p2Wins > p1Wins ? "text-violet-300" : "text-white/40"}`}>{p2Wins}</div>
                    <div className="text-[10px] text-muted-foreground/50 mt-1 truncate">{p2.ign}</div>
                  </div>
                </div>
              </div>

              {/* Tier comparison per gamemode */}
              <div className="glass-card border border-white/8 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-white/5 bg-black/20">
                  <div className="grid grid-cols-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground/40">
                    <div className="text-right truncate">{p1.ign}</div>
                    <div className="text-center">Gamemode</div>
                    <div className="truncate">{p2.ign}</div>
                  </div>
                </div>
                <div className="px-5">
                  {activeGamemodes.length === 0 ? (
                    <div className="py-10 text-center text-sm text-muted-foreground">No shared gamemodes found</div>
                  ) : (
                    GAMEMODES.map(gm => (
                      <TierRow
                        key={gm.id}
                        gmId={gm.id}
                        gmName={gm.name}
                        left={p1.tiers[gm.id]}
                        right={p2.tiers[gm.id]}
                      />
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
