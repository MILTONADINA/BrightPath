/**
 * Child process of the FR-009 tests: builds counselor/student/both route entries or the
 * entire real portal index.html/main.tsx graph with Rollup in the given mode
 * (no config file, no env files) and
 * prints one JSON line per chunk: its file name, size and the marker patterns
 * its code matches. Run outside jsdom because esbuild refuses that environment.
 *
 * student-sdk compiles and executes both real student counseling wrappers with
 * a counting transport double. It cannot contact a backend/provider.
 * This is an isolated build proof, not a deployment/provenance receipt.
 * usage: node counseling-bundle.build.mjs <mode> '<json regex sources>' [counselor|student|both|portal|student-sdk]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { build } from 'vite';
import react from '@vitejs/plugin-react-swc';

const PORTAL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const ENTRY = '\0release-entry';
const [mode, markerJson, scope = 'counselor'] = process.argv.slice(2);
const markers = JSON.parse(markerJson).map((source) => new RegExp(source, 'i'));
const entries = {
  counselor:
    'import { counselorRoutes } from "@/routes/counselor.routes";\nglobalThis.__routes = counselorRoutes;',
  student:
    'import { studentRoutes } from "@/routes/student.routes";\nglobalThis.__routes = studentRoutes;',
  both: 'import { counselorRoutes } from "@/routes/counselor.routes";\nimport { studentRoutes } from "@/routes/student.routes";\nglobalThis.__routes = [...counselorRoutes, ...studentRoutes];',
};
if (!['portal', 'student-sdk'].includes(scope) && !Object.hasOwn(entries, scope)) {
  throw new Error(`Unknown route scope: ${scope}`);
}
const sdkProbe = scope === 'student-sdk';
const TRANSPORT = '\0probe-transport';
const sdkEntry = `
  import { fetchCounselingSessions, createCounselingSession } from '@/lib/api/students/core';
  globalThis.__probe = Promise.allSettled([
    fetchCounselingSessions('synthetic-student'),
    createCounselingSession({student_id: 'synthetic-student', counselor_id: 'synthetic-counselor', session_date: '2026-12-08', reason: 'synthetic'})
  ]).then(results => ({calls: globalThis.__calls ?? 0, results: results.map(r => r.status === 'rejected' ? r.reason.message : r.status)}));
`;

const result = await build({
  configFile: false,
  root: PORTAL_ROOT,
  mode,
  envDir: false,
  logLevel: 'silent',
  resolve: { alias: { '@': path.resolve(PORTAL_ROOT, 'src') } },
  plugins: [
    react(),
    {
      name: 'release-entry',
      enforce: 'pre',
      resolveId: (id) => {
        if (sdkProbe && /(?:^|\/)backendApi$/.test(id)) return TRANSPORT;
        return id === ENTRY ? ENTRY : null;
      },
      load: (id) =>
        id === TRANSPORT
          ? `const call = async () => { globalThis.__calls = (globalThis.__calls ?? 0) + 1; return {data: []}; }; export const backendApi = {get: call, post: call};`
          : id === ENTRY
            ? sdkProbe
              ? sdkEntry
              : entries[scope]
            : null,
    },
  ],
  build: {
    write: false,
    minify: false,
    sourcemap: false,
    rollupOptions: {
      input: scope === 'portal' ? path.resolve(PORTAL_ROOT, 'index.html') : ENTRY,
      external: ['logrocket', '@datadog/browser-rum', '@bugsnag/js', '@bugsnag/plugin-react'],
      ...(sdkProbe ? { output: { format: 'iife', inlineDynamicImports: true } } : {}),
    },
  },
});

const outputs = Array.isArray(result) ? result : [result];
if (sdkProbe) {
  const chunks = outputs.flatMap((o) => o.output).filter((o) => o.type === 'chunk');
  if (chunks.length !== 1) throw new Error('SDK_PROBE_EXPECTED_ONE_EXECUTABLE_CHUNK');
  const context = {};
  runInNewContext(chunks[0].code, context);
  process.stdout.write(`${JSON.stringify(await context.__probe)}\n`);
  process.exit(0);
}
for (const chunk of outputs.flatMap((o) => o.output).filter((o) => o.type === 'chunk')) {
  process.stdout.write(
    `${JSON.stringify({
      file: chunk.fileName,
      size: chunk.code.length,
      hits: markers.filter((m) => m.test(chunk.code)).map((m) => m.source),
      modules: Object.keys(chunk.modules).map((id) =>
        path.relative(PORTAL_ROOT, id).split(path.sep).join('/')
      ),
    })}\n`
  );
}
