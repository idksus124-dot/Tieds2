import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { TierBadge } from "@/components/ui/tier-badge";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import { Trophy, Swords, Star, TrendingUp, Shield, Zap, Award, GitCompare } from "lucide-react";
import { fetchPlayer, GAMEMODES, type PlayerDetail } from "@/lib/api";
import { GamemodeIcon } from "@/lib/gamemode-icons";
import { timeAgo } from "@/lib/tierlist-api";
import { Link } from "wouter";

/* ── Achievements ────────────────────────────────────────── */
interface AchievementDef {
  id: string;
  label: string;
  desc: string;
  icon: React.ReactNode;
  color: string;
}

const ACHIEVEMENT_DEFS: AchievementDef[] = [
  { id: "ranked",     label: "Ranked",     desc: "Has at least one tier",         icon: <Star className="w-3.5 h-3.5" />,      color: "text-yellow-400 bg-yellow-500/15 border-yellow-500/30" },
  { id: "multi_mode", label: "Multi-Mode", desc: "Active in 2+ gamemodes",        icon: <Shield className="w-3.5 h-3.5" />,    color: "text-blue-400 bg-blue-500/15 border-blue-500/30" },
  { id: "versatile",  label: "Versatile",  desc: "Active in 4+ gamemodes",        icon: <Award className="w-3.5 h-3.5" />,     color: "text-cyan-400 bg-cyan-500/15 border-cyan-500/30" },
  { id: "high_tier",  label: "High Tier",  desc: "Has an HT tier in any gamemode", icon: <TrendingUp className="w-3.5 h-3.5" />, color: "text-purple-400 bg-purple-500/15 border-purple-500/30" },
  { id: "ht2",        label: "HT2+",       desc: "Reached HT2 or higher",         icon: <Swords className="w-3.5 h-3.5" />,    color: "text-pink-400 bg-pink-500/15 border-pink-500/30" },
  { id: "lt1",        label: "LT1+",       desc: "Reached LT1 or higher",         icon: <Trophy className="w-3.5 h-3.5" />,    color: "text-amber-400 bg-amber-500/15 border-amber-500/30" },
  { id: "ht1",        label: "Elite",      desc: "Reached HT1 in any gamemode",   icon: <Zap className="w-3.5 h-3.5" />,       color: "text-primary bg-primary/15 border-primary/30" },
];

const TIER_SCORE: Record<string, number> = {
  HT1: 10, LT1: 9, HT2: 8, LT2: 7, HT3: 6, LT3: 5, HT4: 4, LT4: 3, HT5: 2, LT5: 1,
};

function computeAchievements(player: PlayerDetail): Set<string> {
  const earned = new Set<string>();
  const ratings = player.ratings;
  const gamemodeCount = ratings.length;
  const bestScore = ratings.length > 0 ? Math.max(...ratings.map(r => TIER_SCORE[r.tier] ?? 0)) : 0;

  if (gamemodeCount >= 1) earned.add("ranked");
  if (gamemodeCount >= 2) earned.add("multi_mode");
  if (gamemodeCount >= 4) earned.add("versatile");
  if (ratings.some(r => r.tier.startsWith("HT"))) earned.add("high_tier");
  if (bestScore >= TIER_SCORE["HT2"]) earned.add("ht2");
  if (bestScore >= TIER_SCORE["LT1"]) earned.add("lt1");
  if (bestScore >= TIER_SCORE["HT1"]) earned.add("ht1");

  return earned;
}

const stagger = { hidden: {}, visible: { transition: { staggerChildren: 0.07 } } };
const fadeUp = { hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0 } };

/* ── Main page ───────────────────────────────────────────── */
export default function PlayerProfile() {
  const [, params] = useRoute("/players/:ign");
  const ign = params?.ign ?? "";

  const { data: player, isLoading } = useQuery({
    queryKey: ["player", ign],
    queryFn: () => fetchPlayer(ign),
    enabled: !!ign,
  });

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center py-12">
        <div className="w-full max-w-7xl px-4 grid grid-cols-1 lg:grid-cols-4 gap-8">
          <Skeleton className="h-96 rounded-2xl bg-white/5" />
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-36 rounded-2xl bg-white/5" />)}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 text-muted-foreground py-20">
        <p className="text-xl font-black text-white">Player not found</p>
        <p className="text-sm">"{ign}" hasn't been ranked by the bot yet.</p>
      </div>
    );
  }

  const earned = computeAchievements(player);

  return (
    <div className="flex-1 flex flex-col items-center py-12">
      <div className="w-full max-w-7xl px-4 grid grid-cols-1 lg:grid-cols-4 gap-8">

        {/* ── Sidebar ── */}
        <motion.div className="lg:col-span-1 flex flex-col gap-5" initial="hidden" animate="visible" variants={stagger}>

          {/* Avatar card */}
          <motion.div variants={fadeUp} className="glass-card rounded-2xl overflow-hidden border border-white/10">
            <div className="relative flex flex-col items-center pt-6 pb-5 px-6">
              <div className="absolute top-0 inset-x-0 h-20 bg-gradient-to-b from-primary/30 to-transparent" />
              <img
                src={`https://mc-heads.net/body/${player.ign}/100`}
                alt={player.ign}
                className="w-24 h-auto drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)] z-10 mb-4"
                onError={e => { (e.target as HTMLImageElement).src = `https://mc-heads.net/avatar/${player.ign}/96`; }}
              />
              <h1 className="text-2xl font-black text-white z-10">{player.ign}</h1>
              {player.bestTier && (
                <div className="mt-3 z-10">
                  <TierBadge tierName={player.bestTier} tierColor={player.bestTierColor} />
                </div>
              )}
              {player.userId && (
                <div className="text-[10px] text-muted-foreground/40 font-mono mt-3 truncate w-full text-center z-10">
                  Discord: {player.userId}
                </div>
              )}
              <Link href={`/compare?a=${encodeURIComponent(player.ign)}`} className="mt-4 z-10 w-full">
                <div className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary/15 hover:bg-primary/25 border border-primary/30 hover:border-primary/50 text-primary text-xs font-bold transition-all duration-200">
                  <GitCompare className="w-3.5 h-3.5" />
                  Compare Player
                </div>
              </Link>
            </div>
          </motion.div>

          {/* Stats overview */}
          <motion.div variants={fadeUp} className="glass-card p-5 rounded-2xl border border-white/10">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-4">Overview</h3>
            <div className="space-y-3">
              {[
                { label: "Gamemodes Ranked", value: player.rankedGamemodes, bold: true },
                { label: "Best Tier", value: player.bestTier ?? "Unranked", bold: true, color: "text-primary" },
              ].map(({ label, value, bold, color }) => (
                <div key={label} className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{label}</span>
                  <span className={`text-sm ${bold ? "font-bold text-white" : "font-medium"} ${color ?? ""}`}>{value}</span>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Achievements */}
          <motion.div variants={fadeUp} className="glass-card p-5 rounded-2xl border border-white/10">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-4">Achievements</h3>
            <div className="flex flex-wrap gap-2">
              {ACHIEVEMENT_DEFS.map(a => (
                <div
                  key={a.id}
                  title={a.desc}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-all duration-200 ${
                    earned.has(a.id) ? a.color : "text-white/20 bg-white/5 border-white/10 grayscale"
                  }`}
                >
                  {a.icon}
                  <span>{a.label}</span>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>

        {/* ── Main content ── */}
        <div className="lg:col-span-3 flex flex-col gap-8">

          {/* Gamemode Tiers */}
          <div>
            <motion.h2 initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
              className="text-xl font-bold text-white mb-4">
              Tier Ratings
            </motion.h2>
            <motion.div variants={stagger} initial="hidden" animate="visible" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {player.ratings.map(rating => (
                <motion.div
                  key={rating.gamemode}
                  variants={fadeUp}
                  className="glass-card rounded-2xl overflow-hidden border border-white/10 hover:border-primary/40 transition-colors duration-300"
                >
                  <div className="flex items-center justify-between px-4 py-2.5 bg-black/30 border-b border-white/5">
                    <div className="flex items-center gap-2">
                      <GamemodeIcon name={rating.gamemodeName} size={16} />
                      <span className="font-bold text-sm text-white">{rating.gamemodeName}</span>
                    </div>
                    <TierBadge tierName={rating.tier} tierColor={rating.tierColor} />
                  </div>
                  <div className="px-4 py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div
                          className="text-3xl font-black leading-none"
                          style={{ color: rating.tierColor ?? "hsl(270, 80%, 70%)" }}
                        >
                          {rating.tier}
                        </div>
                        <div className="text-[10px] text-muted-foreground uppercase tracking-widest mt-0.5">Tier</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">Updated</div>
                        <div className="text-xs font-semibold text-white/60">{timeAgo(rating.updatedAt)}</div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
              {player.ratings.length === 0 && (
                <motion.div variants={fadeUp} className="col-span-full py-8 text-center text-muted-foreground glass-card rounded-xl">
                  No tiers assigned yet.
                </motion.div>
              )}
            </motion.div>
          </div>

          {/* All Tiers table */}
          {player.ratings.length > 0 && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.1 }}>
              <h2 className="text-xl font-bold text-white mb-4">All Tiers</h2>
              <div className="glass-card rounded-2xl overflow-hidden border border-white/10">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-[10px] text-muted-foreground uppercase tracking-widest bg-black/60 border-b border-white/10">
                      <tr>
                        <th className="px-4 py-3">Gamemode</th>
                        <th className="px-4 py-3">Tier</th>
                        <th className="px-4 py-3 text-right">Updated</th>
                      </tr>
                    </thead>
                    <tbody>
                      {GAMEMODES.map(gm => {
                        const rating = player.ratings.find(r => r.gamemode === gm.id);
                        return (
                          <tr key={gm.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <GamemodeIcon name={gm.name} size={14} />
                                <span className="font-medium text-sm">{gm.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {rating
                                ? <TierBadge tierName={rating.tier} tierColor={rating.tierColor} />
                                : <span className="text-xs text-muted-foreground/40">—</span>}
                            </td>
                            <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                              {rating ? timeAgo(rating.updatedAt) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}
