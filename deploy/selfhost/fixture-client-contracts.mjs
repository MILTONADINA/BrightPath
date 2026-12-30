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

/**
 * The source with every comment blanked to spaces (newlines kept, so offsets and line numbers hold). A
 * mention of a route, an operation or the bound fields inside a comment is not a request and carries no
 * binding (INV-VERIFY-220). Strings and template literals are kept; `${...}` nesting is followed.
 */
export function stripComments(source) {
  const out = source.split('');
  const blank = (from, to) => { for (let k = from; k < to; k++) if (out[k] !== '\n') out[k] = ' '; };
  const stack = []; // open template literals: brace depth inside the current ${...}
  let i = 0;
  const n = source.length;
  const skipString = (q) => { i++; while (i < n && source[i] !== q) { if (source[i] === '\\') i++; if (source[i] === '\n') break; i++; } i++; };
  while (i < n) {
    const c = source[i];
    const inTemplateText = stack.length && stack[stack.length - 1] === -1;
    if (inTemplateText) {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { stack.pop(); i++; continue; }
      if (c === '$' && source[i + 1] === '{') { stack[stack.length - 1] = 0; i += 2; continue; }
      i++; continue;
    }
    if (c === '/' && source[i + 1] === '/') { const e = source.indexOf('\n', i); const end = e < 0 ? n : e; blank(i, end); i = end; continue; }
    if (c === '/' && source[i + 1] === '*') { const e = source.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; blank(i, end); i = end; continue; }
    if (c === "'" || c === '"') { skipString(c); continue; }
    if (c === '`') { stack.push(-1); i++; continue; }
    if (stack.length && c === '{') { stack[stack.length - 1]++; i++; continue; }
    if (stack.length && c === '}') {
      if (stack[stack.length - 1] === 0) stack[stack.length - 1] = -1; else stack[stack.length - 1]--;
      i++; continue;
    }
    i++;
  }
  return out.join('');
}

/** The text of the call whose opening parenthesis is at `open`, through its balanced closing one. */
function callText(code, open) {
  let depth = 0;
  for (let k = open; k < code.length; k++) {
    if (code[k] === '(') depth++;
    else if (code[k] === ')' && --depth === 0) return code.slice(open, k + 1);
  }
  return code.slice(open);
}

/** The step-up call carries the shared helper's result: called inline, or a local assigned from it in this call site. */
function carriesHelper(call, before) {
  if (call.includes(`${SHARED_CLIENT_BINDING}(`)) return true;
  const assigned = new RegExp(`\\b(?:const|let|var)\\s+(\\w+)\\s*=\\s*(?:await\\s+)?${SHARED_CLIENT_BINDING}\\(`, 'g');
  return [...before.matchAll(assigned)].some((m) => new RegExp(`\\b${m[1]}\\b`).test(call));
}

const lineOf = (code, index) => code.slice(0, index).split('\n').length;

/** `code` (comments already stripped) with string and template-literal TEXT blanked; `${...}` code is kept. */
function blankStrings(code) {
  const out = code.split('');
  const stack = [];
  let i = 0;
  const n = code.length;
  while (i < n) {
    const c = code[i];
    if (stack.length && stack[stack.length - 1] === -1) {
      if (c === '`') { stack.pop(); i++; continue; }
      if (c === '$' && code[i + 1] === '{') { stack[stack.length - 1] = 0; i += 2; continue; }
      if (c === '\\') { out[i] = ' '; if (code[i + 1] !== '\n') out[i + 1] = ' '; i += 2; continue; }
      if (c !== '\n') out[i] = ' ';
      i++; continue;
    }
    if (c === "'" || c === '"') {
      i++;
      while (i < n && code[i] !== c && code[i] !== '\n') { if (code[i] === '\\') { out[i] = ' '; i++; } if (i < n && code[i] !== '\n') out[i] = ' '; i++; }
      i++; continue;
    }
    if (c === '`') { stack.push(-1); i++; continue; }
    if (stack.length && c === '{') { stack[stack.length - 1]++; i++; continue; }
    if (stack.length && c === '}') {
      if (stack[stack.length - 1] === 0) stack[stack.length - 1] = -1; else stack[stack.length - 1]--;
      i++; continue;
    }
    i++;
  }
  return out.join('');
}

const NOT_FUNCTION_HEAD = /\b(?:if|for|while|switch|catch|with)\s*$/;
const FUNCTION_HEAD = /(?:\bfunction\b\s*\*?\s*[\w$]*|[\w$]+)\s*$/;

/** Whether the `{` at `open` (in string-blanked code) starts a function body. */
function opensFunctionBody(code, open) {
  let k = open - 1;
  while (k >= 0 && /\s/.test(code[k])) k--;
  if (code[k] === '>' && code[k - 1] === '=') return true;
  if (code[k] !== ')') return false;
  let depth = 0;
  for (; k >= 0; k--) {
    if (code[k] === ')') depth++;
    else if (code[k] === '(' && --depth === 0) break;
  }
  const head = code.slice(Math.max(0, k - 80), Math.max(0, k));
  return !NOT_FUNCTION_HEAD.test(head) && FUNCTION_HEAD.test(head);
}

/** The end of a concise arrow body that starts at `from`: the first `,` `;` or unmatched closer at depth 0. */
function conciseEnd(code, from) {
  let depth = 0;
  for (let k = from; k < code.length; k++) {
    const c = code[k];
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (depth === 0) return k; depth--; }
    else if ((c === ',' || c === ';') && depth === 0) return k;
  }
  return code.length;
}

/**
 * Every function body in the code as [start, end) (INV-VERIFY-220): block bodies of function
 * declarations/expressions, methods and arrows, and concise arrow bodies. The scope of a position is the
 * innermost range containing it; top level is scope -1.
 */
export function functionScopes(source) {
  const code = blankStrings(source);
  const ranges = [];
  const open = [];
  for (let k = 0; k < code.length; k++) {
    const c = code[k];
    if (c === '{') open.push(opensFunctionBody(code, k) ? k : -1);
    else if (c === '}') { const start = open.pop(); if (start !== undefined && start >= 0) ranges.push([start, k + 1]); }
    else if (c === '=' && code[k + 1] === '>') {
      let b = k + 2;
      while (b < code.length && /\s/.test(code[b])) b++;
      if (code[b] !== '{') ranges.push([b, conciseEnd(code, b)]);
    }
  }
  return ranges;
}

function scopeOf(ranges, index) {
  let best = -1;
  let size = Infinity;
  ranges.forEach(([s, e], i) => { if (s <= index && index < e && e - s < size) { best = i; size = e - s; } });
  return best;
}

/**
 * Findings for one client source text, PER CALL SITE (INV-VERIFY-220). Every request that names a bound
 * route must be preceded by its OWN step-up call (`elevate(`), issued after the previous bound request
 * (a step-up is single-use), and that call's own arguments must carry the binding: the bound operation
 * named, or both bound fields; and for a shared-helper operation, the shared helper's result. The step-up
 * must be in the SAME function as the request (innermost function scope, see functionScopes). A mention
 * elsewhere in the file (another function, a comment, a log line) satisfies nothing.
 */
export function checkClient(source, requirements) {
  const code = stripComments(source);
  const scopes = functionScopes(code);
  const hits = [];
  for (const r of requirements) {
    const re = new RegExp(pathPattern(r.path).source, 'g');
    for (const m of code.matchAll(re)) hits.push({ index: m.index, r });
  }
  hits.sort((a, b) => a.index - b.index);
  const findings = [];
  let previous = 0;
  for (const { index, r } of hits) {
    const where = `${r.method} ${r.path} (line ${lineOf(code, index)})`;
    const window = code.slice(previous, index);
    previous = index + 1;
    const at = window.lastIndexOf('elevate(');
    const sameFunction = at >= 0 && scopeOf(scopes, (previous - 1 - window.length) + at) === scopeOf(scopes, index);
    if (at < 0 || !sameFunction) {
      const elsewhere = at >= 0 ? ' (the nearest step-up is in another function)' : '';
      findings.push(`${where}: no operation-bound step-up (${r.purpose} bound to ${r.operation}) is sent for this request${elsewhere}`);
      continue;
    }
    const call = callText(code, (previous - 1 - window.length) + at + 'elevate'.length);
    const opNamed = call.includes(r.operation) || call.includes(r.operation.replace(/^control-plane:/, ''));
    const fields = /idempotency_?[kK]ey/.test(call) && /evidence_?[dD]igest/.test(call);
    if (!opNamed && !fields) findings.push(`${where}: the step-up before this request is not bound (${r.purpose} bound to ${r.operation})`);
    if (r.sharedHelper && !carriesHelper(call, window.slice(0, at))) {
      findings.push(`${where}: the bound step-up must come from ${SHARED_CLIENT_BINDING}() (deploy/selfhost/seed/first-school-onboarding.mjs)`);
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
