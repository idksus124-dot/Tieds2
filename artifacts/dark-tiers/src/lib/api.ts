export const TIER_SCORE: Record<string, number> = {
  HT1: 10, LT1: 9, HT2: 8, LT2: 7, HT3: 6, LT3: 5, HT4: 4, LT4: 3, HT5: 2, LT5: 1,
};

export const TIER_COLOR: Record<string, string> = {
  HT1: "#f59e0b", LT1: "#fbbf24",
  HT2: "#e879f9", LT2: "#c084fc",
  HT3: "#818cf8", LT3: "#60a5fa",
  HT4: "#34d399", LT4: "#86efac",
  HT5: "#94a3b8", LT5: "#6b7280",
};

export const GAMEMODES = [
  { id: "sword",   name: "Sword"   },
  { id: "axe",     name: "Axe"     },
  { id: "smp",     name: "SMP"     },
  { id: "crystal", name: "Crystal" },
  { id: "uhc",     name: "UHC"     },
  { id: "diapot",  name: "DiaPot"  },
  { id: "nethpot", name: "NethPot" },
  { id: "mace",    name: "Mace"    },
] as const;

export interface PlayerTierEntry {
  tier: string;
  tierColor: string | null;
  updatedAt: string;
}

export interface LeaderboardPlayer {
  rank: number;
  ign: string;
  userId: string | null;
  guildId: string | null;
  tiers: Record<string, PlayerTierEntry>;
  bestTier: string | null;
  bestTierColor: string | null;
  bestScore: number;
  rankedGamemodes: number;
}

export interface PlayerRating {
  gamemode: string;
  gamemodeName: string;
  tier: string;
  tierColor: string | null;
  score: number;
  updatedAt: string;
}

export interface PlayerDetail {
  ign: string;
  userId: string | null;
  guildId: string | null;
  ratings: PlayerRating[];
  bestTier: string | null;
  bestTierColor: string | null;
  bestScore: number;
  rankedGamemodes: number;
}

export interface Stats {
  totalPlayers: number;
  totalMatches: number;
  gamemodes: number;
}

export async function fetchLeaderboard(): Promise<LeaderboardPlayer[]> {
  const res = await fetch("/api/leaderboard");
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

export async function fetchPlayer(ign: string): Promise<PlayerDetail | null> {
  const res = await fetch(`/api/player/${encodeURIComponent(ign)}`);
  if (!res.ok) return null;
  return res.json();
}

export async function fetchStats(): Promise<Stats> {
  const res = await fetch("/api/stats");
  if (!res.ok) return { totalPlayers: 0, totalMatches: 0, gamemodes: 8 };
  return res.json();
}
