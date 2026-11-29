/**
 * Child process of counseling-bundle.FR-009.test.ts: builds the counselor route
 * module with Rollup in the given Vite mode (no config file, no env files) and
 * prints one JSON line per chunk: its file name, size and the marker patterns
 * its code matches. Run outside jsdom because esbuild refuses that environment.
 *
 * usage: node counseling-bundle.build.mjs <mode> '<json array of regex sources>'
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import react from "@vitejs/plugin-react-swc";

const PORTAL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const ENTRY = "\0release-entry";
const [mode, markerJson] = process.argv.slice(2);
const markers = JSON.parse(markerJson).map((source) => new RegExp(source, "i"));

const result = await build({
  configFile: false,
  root: PORTAL_ROOT,
  mode,
  envDir: false,
  logLevel: "silent",
  resolve: { alias: { "@": path.resolve(PORTAL_ROOT, "src") } },
  plugins: [
    react(),
    {
      name: "release-entry",
      resolveId: (id) => (id === ENTRY ? ENTRY : null),
      load: (id) =>
        id === ENTRY
          ? 'import { counselorRoutes } from "@/routes/counselor.routes";\nglobalThis.__routes = counselorRoutes;'
          : null,
    },
  ],
  build: {
    write: false,
    minify: false,
    sourcemap: false,
    rollupOptions: {
      input: ENTRY,
      external: ["logrocket", "@datadog/browser-rum", "@bugsnag/js", "@bugsnag/plugin-react"],
    },
  },
});

const outputs = Array.isArray(result) ? result : [result];
for (const chunk of outputs.flatMap((o) => o.output).filter((o) => o.type === "chunk")) {
  process.stdout.write(
    `${JSON.stringify({
      file: chunk.fileName,
      size: chunk.code.length,
      hits: markers.filter((m) => m.test(chunk.code)).map((m) => m.source),
    })}\n`,
  );
}
