#!/usr/bin/env node
/**
 * INV-CONC-005 independent witness for gate [45a].
 *
 * ADR-005 moved Portal sign-in, refresh, recovery and logout behind the NestJS
 * BFF, so the resolved-error detector
 * (scripts/check-browser-supabase-resolved-errors.mjs) now records a relevant
 * call population of zero. A zero population is only evidence when something
 * other than the detector's own TypeScript-AST parser agrees with it: a broken
 * detector that sees nothing would otherwise pass forever.
 *
 * This witness shares no code with the detector. It walks each browser surface
 * with its own production-source filter, strips comments with its own lexer,
 * and searches plain text for Supabase Auth and Edge Functions member calls,
 * namespace aliases, and imports of a Supabase client module. It then runs the
 * real detector CLI (`--evidence-json`) and FAILS when:
 *   - the detector reports zero relevant calls on a surface where the text
 *     search finds an Auth/Functions call, alias or client import;
 *   - the detector reports relevant calls the text search cannot see at all
 *     (the witness itself has gone blind);
 *   - a surface walks fewer production files than the detector baseline floor;
 *   - the detector produces no readable evidence.
 *
 * Usage:
 *   node scripts/check-browser-supabase-zero-witness.mjs
 *   node scripts/check-browser-supabase-zero-witness.mjs --selftest
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = resolve(".");
const CLAUSE = "INV-CONC-005";
const DETECTOR = "scripts/check-browser-supabase-resolved-errors.mjs";
const FLOORS_FILE = "scripts/.browser-supabase-resolved-errors-baseline";
const SURFACE_ROOTS = Object.freeze({
  portal: "apps/portal/src",
  marketing: "apps/marketing/src",
});
const EXCLUDED_DIRS = new Set([
  "node_modules", ".next", "dist", "build", "coverage", "vendor",
  "test", "tests", "__tests__", "__mocks__", "generated", "__generated__",
]);
const GENERATED_FILES = new Set([
  "apps/portal/src/integrations/supabase/client.ts",
  "apps/portal/src/integrations/supabase/types.ts",
]);

/** Own production filter: source extensions, no declarations, tests or stories. */
export function isProductionSource(rel) {
  const posix = rel.split(sep).join("/");
  if (!/\.(?:[jt]sx?)$/i.test(posix) || /\.d\.ts$/i.test(posix)) return false;
  if (/\.(?:test|spec|stories)\.[jt]sx?$/i.test(posix)) return false;
  if (GENERATED_FILES.has(posix)) return false;
  return !posix.split("/").some((part) => EXCLUDED_DIRS.has(part));
}

/**
 * Remove // and block comments without modelling string state: JSX text such
 * as `Don't` would desynchronise a quote tracker and hide real code. A comment
 * opener counts only at a line start or after whitespace or a delimiter, so a
 * URL (`https://`) or a path glob inside quoted text is kept. Any misread
 * keeps text, which can only add hits: the witness fails closed.
 */
export function stripComments(source) {
  const opener = /(^|[\s;{}()\[\],=])(\/\/[^\n]*|\/\*[\s\S]*?\*\/)/g;
  return source.replace(opener, (_m, lead, comment) => lead + comment.replace(/[^\n]/g, " "));
}

const IDENT = "[A-Za-z_$][\\w$]*";
const DOT = "\\s*\\??\\.\\s*";
const CODE_PATTERNS = Object.freeze([
  ["auth member call", new RegExp(`\\.\\s*auth${DOT}(?:${IDENT}${DOT})*${IDENT}\\s*(?:\\?\\.)?\\s*\\(`, "g")],
  ["functions invoke call", new RegExp(`\\.\\s*functions${DOT}invoke\\s*(?:\\?\\.)?\\s*\\(`, "g")],
  ["auth/functions namespace alias", new RegExp(`=\\s*${IDENT}(?:${DOT}${IDENT})*${DOT}(?:auth|functions)\\s*(?:;|$)`, "gm")],
]);
const TEXT_PATTERNS = Object.freeze([
  ["auth/functions bracket access", /\[\s*(['"`])(?:auth|functions)\1\s*\]/g],
]);
const IMPORT_FORMS = Object.freeze([
  /\bimport\s+(type\s+)?([^'"`;]*?)\s*\bfrom\s*(['"])([^'"]+)\3/g,
  /\bexport\s+(type\s+)?([^'"`;]*?)\s*\bfrom\s*(['"])([^'"]+)\3/g,
]);
const CLIENT_MODULE = /(?:^|\/)integrations\/supabase\/client$|(?:^|\/)supabase-client$/;
const SUPABASE_PACKAGE = /^@supabase\//;
const CLIENT_FACTORIES = /\b(?:createClient|createBrowserClient|createServerClient|SupabaseClient)\b/;

function lineOf(text, index) {
  return text.slice(0, index).split("\n").length;
}

function importIsClient(typeOnly, clause, specifier) {
  if (CLIENT_MODULE.test(specifier)) return true;
  if (!SUPABASE_PACKAGE.test(specifier) || typeOnly) return false;
  const named = /\{([^}]*)\}/.exec(clause);
  const outside = clause.replace(/\{[^}]*\}/, "").replace(/,/g, " ").trim();
  if (outside) return true; // default or namespace import of the package value
  const values = (named?.[1] ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item && !item.startsWith("type "));
  return values.some((item) => CLIENT_FACTORIES.test(item));
}

/** Independent hits for one source text. */
export function witnessHits(file, source) {
  const noComments = stripComments(source);
  const code = noComments;
  const hits = [];
  for (const [kind, pattern] of CODE_PATTERNS) {
    for (const match of code.matchAll(pattern)) {
      hits.push({ file, line: lineOf(code, match.index), kind });
    }
  }
  for (const [kind, pattern] of TEXT_PATTERNS) {
    for (const match of noComments.matchAll(pattern)) {
      hits.push({ file, line: lineOf(noComments, match.index), kind });
    }
  }
  for (const form of IMPORT_FORMS) {
    for (const match of noComments.matchAll(form)) {
      if (importIsClient(Boolean(match[1]), match[2], match[4])) {
        hits.push({ file, line: lineOf(noComments, match.index), kind: `client import ${match[4]}` });
      }
    }
  }
  const dynamic = /\b(?:import|require)\s*\(\s*(['"])([^'"]+)\1\s*\)(?!\s*\.\s*[A-Z])/g;
  for (const match of noComments.matchAll(dynamic)) {
    if (CLIENT_MODULE.test(match[2]) || SUPABASE_PACKAGE.test(match[2])) {
      hits.push({ file, line: lineOf(noComments, match.index), kind: `client import ${match[2]}` });
    }
  }
  const sideEffect = /\bimport\s*(['"])([^'"]+)\1/g;
  for (const match of noComments.matchAll(sideEffect)) {
    if (CLIENT_MODULE.test(match[2]) || SUPABASE_PACKAGE.test(match[2])) {
      hits.push({ file, line: lineOf(noComments, match.index), kind: `client import ${match[2]}` });
    }
  }
  return hits;
}

function walkSurface(rootRel) {
  const files = [];
  const absRoot = join(ROOT, rootRel);
  if (!existsSync(absRoot) || !statSync(absRoot).isDirectory()) return null;
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!EXCLUDED_DIRS.has(entry.name)) walk(abs);
      } else if (entry.isFile() && isProductionSource(relative(ROOT, abs))) {
        files.push(abs);
      }
    }
  })(absRoot);
  return files.sort();
}

/** Pure verdict: every failure the witness reports for one surface. */
export function surfaceVerdict(name, { files, floor, hits, detectorCalls }) {
  const failures = [];
  if (!Number.isInteger(detectorCalls)) {
    failures.push(`${name}: detector evidence has no relevant call count`);
  }
  if (!Number.isInteger(floor) || files < floor) {
    failures.push(`${name}: witness walked ${files} production files, under the detector floor ${floor}`);
  }
  if (detectorCalls === 0 && hits.length > 0) {
    failures.push(
      `${name}: detector reports 0 relevant calls but the independent search finds ${hits.length}:\n  ` +
        hits.map((hit) => `${hit.file}:${hit.line} ${hit.kind}`).join("\n  "),
    );
  }
  if (Number.isInteger(detectorCalls) && detectorCalls > 0 && hits.length === 0) {
    failures.push(`${name}: detector reports ${detectorCalls} relevant calls the independent search cannot see`);
  }
  return failures;
}

function detectorEvidence() {
  const dir = mkdtempSync(join(tmpdir(), "bp-conc005-witness-"));
  const path = join(dir, "detector-evidence.json");
  try {
    spawnSync(process.execPath, [DETECTOR, "--evidence-json", path], {
      cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024,
    });
    return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function runSelfTests() {
  const kinds = (source) => witnessHits("f.ts", source).map((hit) => hit.kind);
  assert.deepEqual(kinds("await supabase.auth.signInWithPassword({ email, password });"), ["auth member call"]);
  assert.deepEqual(kinds("const { error } = await client.auth.mfa.enroll({});"), ["auth member call"]);
  assert.deepEqual(kinds("await supabase?.auth?.getUser();"), ["auth member call"]);
  assert.deepEqual(kinds("await supabase\n  .auth\n  .refreshSession();"), ["auth member call"]);
  assert.deepEqual(kinds("await supabase.functions.invoke('meter');"), ["functions invoke call"]);
  assert.deepEqual(kinds("const auth = supabase.auth;"), ["auth/functions namespace alias"]);
  assert.deepEqual(kinds("await supabase['auth'].getUser();"), ["auth/functions bracket access"]);
  assert.deepEqual(kinds("import { supabase } from '@/integrations/supabase/client';"), ["client import @/integrations/supabase/client"]);
  assert.deepEqual(kinds("import { supabase } from '@/lib/auth/supabase-client';"), ["client import @/lib/auth/supabase-client"]);
  assert.deepEqual(kinds("import { createClient } from '@supabase/supabase-js';"), ["client import @supabase/supabase-js"]);
  assert.deepEqual(kinds("import * as sb from '@supabase/supabase-js';"), ["client import @supabase/supabase-js"]);
  assert.deepEqual(kinds("const m = await import('@supabase/supabase-js');"), ["client import @supabase/supabase-js"]);
  // Spellings that are not a Supabase client use.
  assert.deepEqual(kinds("// supabase.auth.signInWithOAuth was removed (ADR-005)"), []);
  assert.deepEqual(kinds("/* await supabase.functions.invoke('x') */ const a = 1;"), []);
  assert.deepEqual(kinds("t(\"errors.auth.accountLocked\");"), []);
  assert.deepEqual(kinds("const glob = 'src/**/*.ts'; await supabase.auth.signOut();"), ["auth member call"]);
  assert.deepEqual(kinds("const s = 'Don\\'t'; const u = \"https://x.org\"; await supabase.auth.getUser();"), ["auth member call"]);
  assert.deepEqual(kinds("const ok = data.functions.filter((f) => f.exists).length;"), []);
  assert.deepEqual(kinds("import type { User, Session } from '@supabase/supabase-js';"), []);
  assert.deepEqual(kinds("import { User } from '@supabase/supabase-js';"), []);
  assert.deepEqual(kinds("let s: import(\"@supabase/supabase-js\").Session | null = null;"), []);
  assert.deepEqual(kinds("import type { Database } from '@/integrations/supabase/types';"), []);
  assert.deepEqual(kinds("const url = 'https://example.org/a'; // .auth.getUser()"), []);

  assert.equal(isProductionSource("apps/portal/src/lib/a.ts"), true);
  assert.equal(isProductionSource("apps/portal/src/lib/a.test.ts"), false);
  assert.equal(isProductionSource("apps/portal/src/tests/a.ts"), false);
  assert.equal(isProductionSource("apps/portal/src/vite-env.d.ts"), false);
  assert.equal(isProductionSource("apps/portal/src/integrations/supabase/client.ts"), false);

  const hit = [{ file: "apps/portal/src/x.ts", line: 1, kind: "auth member call" }];
  assert.deepEqual(surfaceVerdict("portal", { files: 5, floor: 5, hits: [], detectorCalls: 0 }), []);
  assert.deepEqual(surfaceVerdict("portal", { files: 5, floor: 5, hits: hit, detectorCalls: 1 }), []);
  assert.match(surfaceVerdict("portal", { files: 5, floor: 5, hits: hit, detectorCalls: 0 })[0], /detector reports 0/);
  assert.match(surfaceVerdict("portal", { files: 5, floor: 5, hits: [], detectorCalls: 2 })[0], /cannot see/);
  assert.match(surfaceVerdict("portal", { files: 4, floor: 5, hits: [], detectorCalls: 0 })[0], /under the detector floor/);
  assert.match(surfaceVerdict("portal", { files: 5, floor: 5, hits: [], detectorCalls: undefined })[0], /no relevant call count/);
}

function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--selftest")) {
    console.error(`unknown arguments: ${args.join(" ")}`);
    process.exit(2);
  }
  if (args.includes("--selftest")) {
    runSelfTests();
    console.log(`${CLAUSE} independent zero-population witness selftest: PASS`);
    return;
  }
  let floors;
  try {
    floors = JSON.parse(readFileSync(FLOORS_FILE, "utf8")).surfaces;
  } catch (error) {
    console.error(`${CLAUSE} witness: FAIL cannot read detector floors ${FLOORS_FILE}: ${error.message}`);
    process.exit(1);
  }
  const evidence = detectorEvidence();
  const failures = [];
  if (!evidence?.surfaces) failures.push("detector produced no readable --evidence-json report");
  for (const [name, rootRel] of Object.entries(SURFACE_ROOTS)) {
    const files = walkSurface(rootRel);
    if (!files) {
      failures.push(`${name}: missing production source root ${rootRel}`);
      continue;
    }
    const hits = files.flatMap((abs) => witnessHits(relative(ROOT, abs), readFileSync(abs, "utf8")));
    const detectorCalls = evidence?.surfaces?.[name]?.call_sites;
    console.log(
      `witness ${name}: ${files.length} production files, ${hits.length} independent hits, ` +
        `detector ${detectorCalls ?? "?"} relevant calls`,
    );
    failures.push(
      ...surfaceVerdict(name, {
        files: files.length,
        floor: floors?.[name]?.minimum_source_files,
        hits,
        detectorCalls,
      }),
    );
  }
  if (failures.length) {
    console.error(`${CLAUSE} independent zero-population witness: FAIL\n${failures.join("\n")}`);
    process.exit(1);
  }
  console.log(`${CLAUSE} independent zero-population witness: PASS`);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) main();
