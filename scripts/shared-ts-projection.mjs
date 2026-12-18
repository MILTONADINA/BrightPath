#!/usr/bin/env node
// Generate or verify the TypeScript projection of the OpenAPI operation
// vocabulary consumed through @brightpath/shared/api.
//
//   node scripts/shared-ts-projection.mjs --write   regenerate the file
//   node scripts/shared-ts-projection.mjs --check   exit 1 and name the drifted
//                                                   operations when the committed
//                                                   file differs from generation
//
// Options (used by the test): --spec <openapi.json> --out <file> --min-operations <n>
// Contract mirrors scripts/mobile-dart-sdk.sh: the committed output is a pure
// function of backend/openapi.json; no dependency, no clock, no environment.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_SPEC = 'backend/openapi.json';
export const DEFAULT_OUT = 'packages/shared/src/api/generated/operations.ts';
const HTTP_METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
const WIDTH = 100;
// Operations in backend/openapi.json when this floor was set. It may only rise
// (raise it in the commit that adds operations): an emptied or truncated spec
// fails instead of generating a vacuous table that --check then matches.
export const OPERATION_FLOOR = 3181;

const HEADER = `// GENERATED from backend/openapi.json by scripts/shared-ts-projection.mjs.
// DO NOT EDIT. Regenerate with: node scripts/shared-ts-projection.mjs --write
// Freshness is checked by: node scripts/shared-ts-projection.mjs --check
// (gate [27] of scripts/ci-local-gates.sh).
//
// Scope: the operation vocabulary only. For every OpenAPI operation this table
// carries its operationId, HTTP method, path, tags and every \`x-*\` extension
// (capability / effect / replay vocabulary) the document declares for it,
// unchanged. Typed request and response DTO shapes are NOT projected here; that
// is the named follow-up (generated DTO types from components.schemas).
`;

const q = (s) =>
  s.includes("'") ? JSON.stringify(s) : `'${JSON.stringify(s).slice(1, -1).replace(/\\"/g, '"')}'`;
const key = (k) => (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k) ? k : q(k));

function value(v, indent, lead = indent) {
  if (v === null) return 'null';
  if (typeof v === 'string') return q(v);
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const pad = ' '.repeat(indent);
  const inner = ' '.repeat(indent + 2);
  if (Array.isArray(v)) {
    if (v.length === 0) return '[]';
    const flat = `[${v.map((x) => value(x, 0)).join(', ')}]`;
    if (!flat.includes('\n') && lead + flat.length + 1 <= WIDTH) return flat;
    return `[\n${v.map((x) => `${inner}${value(x, indent + 2)},`).join('\n')}\n${pad}]`;
  }
  const entries = Object.keys(v).sort();
  if (entries.length === 0) return '{}';
  return `{\n${entries.map((k) => `${inner}${key(k)}: ${value(v[k], indent + 2, indent + 4 + key(k).length)},`).join('\n')}\n${pad}}`;
}

/** Collect operations; fails (never drops) on a missing or duplicate operationId. */
export function collectOperations(doc) {
  const ops = new Map();
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const op = item?.[method];
      if (op === undefined) continue;
      const where = `${method.toUpperCase()} ${path}`;
      if (typeof op.operationId !== 'string' || op.operationId.length === 0) {
        throw new Error(`operation without an operationId: ${where}`);
      }
      if (ops.has(op.operationId)) {
        throw new Error(`duplicate operationId ${op.operationId}: ${where}`);
      }
      const extensions = {};
      for (const k of Object.keys(op).sort()) if (k.startsWith('x-')) extensions[k] = op[k];
      ops.set(op.operationId, {
        method: method.toUpperCase(),
        path,
        tags: [...(op.tags ?? [])],
        extensions,
      });
    }
  }
  if (ops.size === 0) throw new Error('the OpenAPI document has no operations (empty or missing paths)');
  return ops;
}

function entry(id, op) {
  const lines = [
    `  ${key(id)}: {`,
    `    method: ${q(op.method)},`,
    `    path: ${q(op.path)},`,
    `    tags: ${value(op.tags, 4, 10)},`,
  ];
  if (Object.keys(op.extensions).length > 0) {
    lines.push(`    extensions: ${value(op.extensions, 4, 16)},`);
  }
  lines.push('  },');
  return lines.join('\n');
}

export function generate(doc) {
  const ops = collectOperations(doc);
  const ids = [...ops.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const body = ids.map((id) => entry(id, ops.get(id))).join('\n');
  return `${HEADER}
export const API_OPERATIONS = {
${body}
} as const;

export type ApiOperations = typeof API_OPERATIONS;
export type ApiOperationId = keyof ApiOperations;
export type ApiOperationMethod = ApiOperations[ApiOperationId]['method'];
export type ApiOperationPath = ApiOperations[ApiOperationId]['path'];
export type ApiOperationTag = ApiOperations[ApiOperationId]['tags'][number];
`;
}

function blocks(text) {
  const map = new Map();
  const re = /^ {2}(\S.*?): \{\n[\s\S]*?^ {2}\},$/gm;
  for (const m of text.matchAll(re)) map.set(m[1], m[0]);
  return map;
}

/**
 * INV-VERIFY-214: the generated directory holds only what this generator
 * writes. A hand-written file placed beside the projection would be exported
 * as "generated" while no freshness check ever compares it with the spec.
 */
export function strayEntries(outPath) {
  const dir = dirname(outPath);
  if (!existsSync(dir)) throw new Error(`generated directory does not exist: ${dir}`);
  const own = basename(outPath);
  return readdirSync(dir)
    .filter((name) => name !== own)
    .sort();
}

/** Operation ids whose generated block differs, was added or was removed. */
export function drift(expected, actual) {
  const a = blocks(expected);
  const b = blocks(actual);
  const names = new Set([...a.keys(), ...b.keys()]);
  return [...names].filter((n) => a.get(n) !== b.get(n)).sort();
}

function parseArgs(argv) {
  const opts = { mode: null, spec: DEFAULT_SPEC, out: DEFAULT_OUT, min: OPERATION_FLOOR };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--write' || arg === '--check') opts.mode = arg;
    else if (arg === '--spec') opts.spec = argv[++i];
    else if (arg === '--out') opts.out = argv[++i];
    else if (arg === '--min-operations') opts.min = Number(argv[++i]);
    else return null;
  }
  return opts.mode && Number.isInteger(opts.min) && opts.min >= 0 ? opts : null;
}

export function main(argv) {
  const opts = parseArgs(argv);
  if (!opts) {
    console.error(
      'usage: node scripts/shared-ts-projection.mjs [--write|--check] [--spec f] [--out f]'
    );
    return 2;
  }
  const specPath = resolve(ROOT, opts.spec);
  const outPath = resolve(ROOT, opts.out);
  if (!existsSync(specPath)) {
    console.error(`FAIL: canonical OpenAPI spec not found: ${opts.spec}`);
    return 1;
  }
  let generated;
  try {
    const doc = JSON.parse(readFileSync(specPath, 'utf8'));
    generated = generate(doc);
    const count = collectOperations(doc).size;
    if (count < opts.min) {
      throw new Error(`${count} operations is below the floor ${opts.min} (the floor only rises)`);
    }
  } catch (error) {
    console.error(`FAIL: cannot generate the TypeScript operation projection: ${error.message}`);
    return 1;
  }
  if (opts.mode === '--write') {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, generated);
    console.log(
      `wrote ${opts.out} (${collectOperations(JSON.parse(readFileSync(specPath, 'utf8'))).size} operations)`
    );
    return 0;
  }
  const stray = strayEntries(outPath);
  if (stray.length > 0) {
    console.error(
      `FAIL: ${dirname(opts.out)} holds entries the generator does not write: ${stray.join(', ')}`
    );
    console.error('only scripts/shared-ts-projection.mjs --write may produce files there.');
    return 1;
  }
  const committed = existsSync(outPath) ? readFileSync(outPath, 'utf8') : '';
  if (committed === generated) {
    console.log(`PASS: ${opts.out} matches ${opts.spec}`);
    return 0;
  }
  const names = drift(generated, committed);
  console.error(`FAIL: ${opts.out} is stale against ${opts.spec}; regenerate with --write.`);
  console.error(
    `drifted operations (${names.length}): ${names.slice(0, 20).join(', ')}${names.length > 20 ? ', ...' : ''}`
  );
  return 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
