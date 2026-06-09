import { getStore } from "@netlify/blobs";
import type { Config } from "@netlify/functions";

export default async (req: Request) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
  };

  /* Optional: protect log listing with the same bot secret */
  const secret = req.headers.get("x-bot-secret");
  const botSecret = process.env.BOT_SECRET;
  if (botSecret && secret !== botSecret) {
    return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), { status: 401, headers });
  }

  try {
    const store = getStore("logs");
    const { blobs } = await store.list();

    /* Sort descending by key (timestamp-prefixed) */
    const sorted = [...blobs].sort((a, b) => b.key.localeCompare(a.key));

    /* Return at most 200 recent log entries */
    const recent = sorted.slice(0, 200);

    const entries = await Promise.all(
      recent.map(async (b) => {
        try {
          return await store.get(b.key, { type: "json" });
        } catch {
          return null;
        }
      })
    );

    return new Response(
      JSON.stringify({
        success: true,
        total: blobs.length,
        entries: entries.filter(Boolean),
      }),
      { headers }
    );
  } catch (err) {
    console.error("[logs] Error fetching logs:", err);
    return new Response(JSON.stringify({ success: false, error: "Failed to fetch logs" }), { status: 500, headers });
  }
};

export const config: Config = { path: "/api/logs" };
