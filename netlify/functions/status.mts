import type { Config } from "@netlify/functions";

export default async () => {
  return new Response(
    JSON.stringify({
      success: true,
      websiteConnected: true,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    }
  );
};

export const config: Config = { path: "/api/status" };
