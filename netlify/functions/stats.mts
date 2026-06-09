import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

export default async () => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const store = getStore("players");
    const { blobs } = await store.list();

    return new Response(JSON.stringify({
      totalPlayers: blobs.length,
      totalMatches: 0,
      gamemodes: 8,
    }), { headers });
  } catch {
    return new Response(JSON.stringify({ totalPlayers: 0, totalMatches: 0, gamemodes: 8 }), { headers });
  }
};

export const config: Config = { path: "/api/stats" };
