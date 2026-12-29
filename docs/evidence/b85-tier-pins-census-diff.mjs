/**
 * AC1 evidence for b85-tier-pins: which compiled HTTP bindings changed census set
 * between two BUILT trees. Read-only. Run from the repo root, with `npm run build`
 * done in <tree>/backend for both trees:
 *   node docs/evidence/b85-tier-pins-census-diff.mjs <base tree> <head tree>
 * Set rules and boot environment mirror scripts/release-artifact-http-census.test.mjs.
 * Each tree is loaded in its own child process.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

function dump(tree, out) {
  const backend = resolve(tree, 'backend');
  const dist = resolve(backend, 'dist');
  const req = createRequire(resolve(backend, 'package.json'));
  for (const key of Object.keys(process.env))
    if (/^(VERCEL|RELEASE_|BRIGHTPATH_|SUPABASE_|BFF_|SWAGGER_|SENTRY_|REDIS|MEILI|FIREBASE|PORT$)/.test(key))
      delete process.env[key];
  Object.assign(process.env, {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://census:census@127.0.0.1:1/census?connect_timeout=1',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'release-census-placeholder',
    SUPABASE_JWT_SECRET: 'release-census-placeholder-secret-32-characters',
    ENCRYPTION_KEY: 'release-census-placeholder-key-32-characters',
    EVENT_FEED_CURSOR_SECRET: 'release-census-placeholder-cursor-secret-32ch',
    FRONTEND_URL: 'http://localhost:8080',
  });
  process.chdir(mkdtempSync(join(tmpdir(), 'bp-census-diff-')));
  req('reflect-metadata');
  const load = (file) => req(resolve(dist, file));
  const { AppModule } = load('app.module.js');
  const { discoverReleaseControllers } = load('release-catalogue/adr007-release-inventory.helper.js');
  const { handlerBindings } = load('release-catalogue/release-catalogue-binding.helper.js');
  const seen = new Set();
  const controllers = new Set();
  const walk = (start) => {
    let mod = start;
    if (!mod) return;
    if (typeof mod === 'object' && typeof mod.forwardRef === 'function') mod = mod.forwardRef();
    if (typeof mod === 'object' && mod.module) {
      (mod.controllers ?? []).forEach((c) => controllers.add(c));
      (mod.imports ?? []).forEach(walk);
      mod = mod.module;
    }
    if (seen.has(mod) || (typeof mod !== 'function' && typeof mod !== 'object')) return;
    seen.add(mod);
    (Reflect.getMetadata('controllers', mod) ?? []).forEach((c) => controllers.add(c));
    (Reflect.getMetadata('imports', mod) ?? []).forEach(walk);
  };
  walk(AppModule);
  const { RELEASE_CATALOGUE_ENTRIES } = load('release-catalogue/release-catalogue.entries.js');
  const { RELEASE_AUTHORITY_PROBE_KEY } = load('common/decorators/release-authority-probe.decorator.js');
  const entries = new Map(RELEASE_CATALOGUE_ENTRIES.map((e) => [e.binding, e]));
  const rows = {};
  for (const d of discoverReleaseControllers([...controllers].filter((c) => typeof c === 'function')))
    for (const handler of d.handlers)
      for (const binding of handlerBindings(d.metatype, handler)) {
        const probe = [handler, d.metatype].some((t) => Reflect.getMetadata(RELEASE_AUTHORITY_PROBE_KEY, t) === true);
        const entry = entries.get(binding);
        const set = probe ? 'probe' : !entry ? 'non-catalogued' : entry.operation_class === 'GENERIC_SYNC' ? 'generic-sync' : 'typed';
        rows[binding] = { set, id: entry?.catalogue_operation_id ?? null };
      }
  writeFileSync(out, JSON.stringify(rows));
  process.exit(0);
}

const [first, second] = process.argv.slice(2);
if (process.env.BP_CENSUS_DUMP === '1') dump(first, second);
else {
  const dir = mkdtempSync(join(tmpdir(), 'bp-census-out-'));
  const [base, head] = [first, second].map((tree, i) => {
    const out = join(dir, `${i}.json`);
    execFileSync(process.execPath, [fileURLToPath(import.meta.url), resolve(tree), out], {
      env: { ...process.env, BP_CENSUS_DUMP: '1' },
    });
    return JSON.parse(readFileSync(out, 'utf8'));
  });
  for (const binding of [...new Set([...Object.keys(base), ...Object.keys(head)])].sort())
    if (base[binding]?.set !== head[binding]?.set)
      console.log(`${base[binding]?.set ?? 'absent'} -> ${head[binding]?.set ?? 'absent'} | ${binding} | ${(head[binding] ?? base[binding]).id}`);
}
