import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

export default async () => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=60",
    "Access-Control-Allow-Origin": "*",
  };

  try {
    const [playerStore, logStore] = [getStore("players"), getStore("logs")];
    const [{ blobs: players }, { blobs: logs }] = await Promise.all([
      playerStore.list(),
      logStore.list(),
    ]);

    return new Response(
      JSON.stringify({
        success: true,
        totalPlayers: players.length,
        totalUpdates: logs.length,
        gamemodes: 8,
      }),
      { headers }
    );
  } catch {
    return new Response(
      JSON.stringify({ success: true, totalPlayers: 0, totalUpdates: 0, gamemodes: 8 }),
      { headers }
    );
  }
};

export const config: Config = { path: "/api/stats" };
