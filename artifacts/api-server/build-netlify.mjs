import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build as esbuild } from "esbuild";
import { mkdirSync } from "node:fs";

globalThis.require = createRequire(import.meta.url);

const artifactDir = path.dirname(fileURLToPath(import.meta.url));
// Single-file Netlify Function: netlify/functions/api.mjs
const outDir = path.resolve(artifactDir, "../../netlify/functions");

mkdirSync(outDir, { recursive: true });

await esbuild({
  entryPoints: [path.resolve(artifactDir, "src/netlify-handler.ts")],
  platform: "node",
  bundle: true,
  format: "esm",
  outdir: outDir,
  entryNames: "api",
  outExtension: { ".js": ".mjs" },
  logLevel: "info",
  // In serverless, pino logs directly to stdout — no worker threads needed
  external: [
    "*.node", "pg-native", "sharp", "canvas", "bcrypt", "argon2",
    "fsevents", "bufferutil", "utf-8-validate", "pino-pretty",
    "thread-stream",
  ],
  sourcemap: false,
  banner: {
    js: `import { createRequire as __bannerCrReq } from 'node:module';
import __bannerPath from 'node:path';
import __bannerUrl from 'node:url';
globalThis.require = __bannerCrReq(import.meta.url);
globalThis.__filename = __bannerUrl.fileURLToPath(import.meta.url);
globalThis.__dirname = __bannerPath.dirname(globalThis.__filename);
`,
  },
});

console.log("Netlify handler built:", path.join(outDir, "api.mjs"));
