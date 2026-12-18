// INV-SEC-268 / INV-VERIFY-086 class check (2026-12-17): a server operation gains an operation-bound
// step-up requirement and a seed/fixture/proof client keeps calling it with a purpose-only (or no) step-up.
// Both the requirement set and the routes are DERIVED from the backend source, so a new bound operation
// is checked against every client the moment it lands; nothing here is a hand-kept list of routes.
//
// usage: node deploy/selfhost/fixture-client-contracts.mjs [extra client files...]
//        (BP_FIXTURE_CLIENT_EXTRA=<colon-separated paths> adds clients that live outside the repository)
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const BOUND_TABLES = [
  'backend/src/release-authority/boot-policy-v2.helper.ts',
  'backend/src/release-authority/boot-policy-v3.helper.ts',
  'backend/src/release-authority/boot-policy-v4.helper.ts',
];
const CATALOGUE = 'backend/src/release-catalogue/release-catalogue.entries.ts';
const INVITATION_VERIFIER = 'backend/src/auth/web-credentials/invitation-elevation.helper.ts';
// The server derives this operation's digest from ORDERED JSON (not the canonical sorted form), so a
// client must use the one shared implementation rather than re-deriving it.
const SHARED_CLIENT_BINDING = 'invitationElevationBinding';
const CLIENT_DIRS = ['deploy/selfhost/seed', 'deploy/selfhost/practice', 'deploy/selfhost/staging-proofs'];

const read = (root, path) => readFileSync(join(root, path), 'utf8');

/** control-plane:release-authority.admit-artifact -> release.authority.admit_artifact */
export function catalogueId(operation) {
  return operation.replace(/^control-plane:/, '').replace(/^release-authority\./, 'release.authority.').replace(/-/g, '_');
}

/** Every operation whose step-up the server accepts only when bound to the exact request. */
export function boundOperations(root = REPO) {
  const ops = new Map();
  for (const file of BOUND_TABLES) {
    const text = read(root, file);
    const constants = Object.fromEntries([...text.matchAll(/export const (\w+) =\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));
    for (const m of text.matchAll(/(?:'([^']+)'|\[(\w+)\]):\s*\[\s*'(PLATFORM_[A-Z_]+)'/g)) {
      const op = m[1] ?? constants[m[2]];
      if (op) ops.set(op, m[3]);
    }
  }
  const verifier = read(root, INVITATION_VERIFIER).match(/const operation = '([^']+)'/);
  if (!verifier) throw new Error(`no bound invitation operation found in ${INVITATION_VERIFIER}`);
  return { ops, sharedHelperOps: new Set([verifier[1]]) };
}

/** catalogue_operation_id -> 'METHOD /api/v1/...' */
export function catalogueBindings(root = REPO) {
  const text = read(root, CATALOGUE);
  const out = new Map();
  for (const m of text.matchAll(/catalogue_operation_id:\s*'([^']+)'[\s\S]*?binding:\s*'([^']+)'/g)) out.set(m[1], m[2]);
  return out;
}

/** The server requirement set: each bound operation with the route it governs. Unmappable = error. */
export function serverRequirements(root = REPO) {
  const { ops, sharedHelperOps } = boundOperations(root);
  const bindings = catalogueBindings(root);
  const requirements = [];
  for (const [operation, purpose] of ops) {
    const binding = bindings.get(catalogueId(operation));
    if (!binding) throw new Error(`bound operation ${operation} has no release-catalogue binding (${catalogueId(operation)})`);
    const [method, path] = binding.split(' ');
    requirements.push({ operation, purpose, method, path, sharedHelper: sharedHelperOps.has(operation) });
  }
  return requirements;
}

export function pathPattern(path) {
  const body = path.replace(/^\/api\/v1/, '').split('/').filter(Boolean)
    .map((seg) => (seg.startsWith(':') ? '(?:\\$\\{[^}]+\\}|[^/\'"`\\s]+)' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');
  return new RegExp(`(?:/api/v1)?/${body}(?=['"\`?]|$)`);
}

/** Findings for one client source text. */
export function checkClient(source, requirements) {
  const findings = [];
  for (const r of requirements) {
    if (!pathPattern(r.path).test(source)) continue;
    const opNamed = source.includes(r.operation) || source.includes(r.operation.replace(/^control-plane:/, ''));
    const fields = /idempotency_?[kK]ey/.test(source) && /evidence_?[dD]igest/.test(source);
    if (!opNamed && !fields) findings.push(`${r.method} ${r.path}: no operation-bound step-up (${r.purpose} bound to ${r.operation}) is sent`);
    if (r.sharedHelper && !source.includes(`${SHARED_CLIENT_BINDING}(`)) {
      findings.push(`${r.method} ${r.path}: the bound step-up must come from ${SHARED_CLIENT_BINDING}() (deploy/selfhost/seed/first-school-onboarding.mjs)`);
    }
  }
  return findings;
}

export function clientFiles(root = REPO, extra = []) {
  const files = [];
  for (const dir of CLIENT_DIRS) {
    if (!existsSync(join(root, dir))) continue;
    for (const name of readdirSync(join(root, dir)).sort()) if (/\.(mjs|cjs|js)$/.test(name)) files.push(join(root, dir, name));
  }
  return [...files, ...extra.filter(Boolean).map((p) => resolve(p))];
}

export function checkAll(root = REPO, extra = []) {
  const requirements = serverRequirements(root);
  const results = clientFiles(root, extra).map((file) => ({ file, findings: checkClient(readFileSync(file, 'utf8'), requirements) }));
  return { requirements, results };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const extra = [...process.argv.slice(2), ...(process.env.BP_FIXTURE_CLIENT_EXTRA ?? '').split(':')];
  const { requirements, results } = checkAll(REPO, extra);
  let bad = 0;
  for (const { file, findings } of results) for (const f of findings) { bad++; console.log(`FAIL ${file}: ${f}`); }
  console.log(`fixture-client-contracts: ${requirements.length} bound operations, ${results.length} clients, ${bad} findings`);
  process.exitCode = bad ? 1 : 0;
}
