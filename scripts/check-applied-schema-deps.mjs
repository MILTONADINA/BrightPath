#!/usr/bin/env node
/**
 * INV-CONTRACT-008 — code must not depend on an unapplied migration.
 *
 * `supabase/migrations/` is a QUEUE, not the schema. The schema that exists in
 * production is `backend/prisma/migrations/0_baseline/migration.sql` plus
 * `backend/prisma/applied-ddl.sql`, which stops at a stated cutoff. A code path
 * that calls a database function defined only in a migration past that cutoff is
 * broken the moment it deploys, and it reviews as correct because the SQL is
 * right there in the tree.
 *
 * R120 found five such RPCs behind the M-Pesa, Airtel, MTN and Stripe payment
 * handlers. A captured payment gets `function not found`, the invoice stays
 * uncredited, and the provider retries forever. Nothing was watching, because
 * "the migration exists" and "the migration ran" look identical in a diff.
 *
 * This scans every `.rpc("name")` call in supabase/functions and backend/src and
 * asserts the function is defined in the APPLIED schema. Names that are known to
 * be pending are declared in the baseline with the migration that will supply
 * them, so the list is a visible deployment blocker rather than a silent one —
 * and a NEW undeclared name fails immediately.
 *
 * Usage:
 *   node scripts/check-applied-schema-deps.mjs
 *   node scripts/check-applied-schema-deps.mjs --update
 *   node scripts/check-applied-schema-deps.mjs --selftest
 */
import {
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join } from "node:path";

const APPLIED = [
  "backend/prisma/migrations/0_baseline/migration.sql",
  "backend/prisma/applied-ddl.sql",
];
const PENDING_DIR = "supabase/migrations";
const SCAN_ROOTS = [
  // First measurement: 211 shipped edge sources after excluding 227 Deno
  // `*_test.ts` fixtures. Tests are not production RPC dependencies.
  ["supabase/functions", 200],
  ["backend/src", 2_000],
];
const BASELINE_FILE = "scripts/.applied-schema-deps-baseline";

/** A walk that finds nothing is not a pass (INV-VERIFY-002). */
const MIN_APPLIED_BYTES = 100_000;

/** `.rpc("name"` / `.rpc('name'` / `.rpc(`name`` — the only spelling that matters. */
export function rpcNamesIn(src) {
  return [...src.matchAll(/\.rpc\(\s*['"`]([A-Za-z_][A-Za-z0-9_]*)['"`]/g)].map(
    (m) => m[1],
  );
}

/**
 * Function names DEFINED by a chunk of SQL. Qualifiers are optional and the
 * schema prefix may be absent — INV-VERIFY-011: a parser that assumes one house
 * style silently drops everything written another way.
 */
export function definedFunctionsIn(sql) {
  const out = new Set();
  const re =
    /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:(?:"?[A-Za-z_][A-Za-z0-9_]*"?)\s*\.\s*)?"?([A-Za-z_][A-Za-z0-9_]*)"?\s*\(/gi;
  for (const m of sql.matchAll(re)) out.add(m[1]);
  return out;
}

export function isScannedSourceName(name) {
  return (
    /\.(ts|tsx|js|mjs)$/.test(name) &&
    !/(?:_test|\.(?:spec|test))\.[tj]sx?$/.test(name)
  );
}

function walk(dir, acc) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "node_modules" || name === "dist") continue;
      walk(p, acc);
    } else if (isScannedSourceName(name)) {
      acc.push(p);
    }
  }
  return acc;
}

const SELFTEST = [
  {
    name: "rpc names are found in every quote style",
    run: () => {
      const n = rpcNamesIn(`a.rpc("one", x); b.rpc('two'); c.rpc(\`three\`)`);
      return n.length === 3 && n.includes("two") && n.includes("three");
    },
  },
  {
    name: "a non-literal rpc argument is not mistaken for a name",
    run: () => rpcNamesIn("client.rpc(fnName, args)").length === 0,
  },
  {
    name: "CREATE FUNCTION is parsed with and without a schema qualifier",
    run: () => {
      const d = definedFunctionsIn(
        "CREATE FUNCTION public.alpha() RETURNS void;\nCREATE OR REPLACE FUNCTION beta(a int) RETURNS int;",
      );
      return d.has("alpha") && d.has("beta");
    },
  },
  {
    name: "quoted and mixed-case definitions are parsed",
    run: () => {
      const d = definedFunctionsIn(
        'create or replace function "public"."Gamma" (x int)',
      );
      return d.has("Gamma");
    },
  },
  {
    name: "a call is not mistaken for a definition",
    run: () => definedFunctionsIn("SELECT alpha();").size === 0,
  },
  {
    name: "Deno, Jest, and Vitest tests are excluded from shipped call sites",
    run: () =>
      isScannedSourceName("index.ts") &&
      !isScannedSourceName("index_test.ts") &&
      !isScannedSourceName("service.spec.ts") &&
      !isScannedSourceName("widget.test.tsx"),
  },
];

function selftest() {
  let bad = 0;
  for (const t of SELFTEST) {
    let ok = false;
    try {
      ok = t.run() === true;
    } catch (error) {
      console.error(`SELFTEST THREW: ${t.name}: ${error.message}`);
    }
    if (!ok) {
      console.error(`SELFTEST FAILED: ${t.name}`);
      bad += 1;
    }
  }
  if (bad) process.exit(1);
  console.log(`PASS: ${SELFTEST.length} selftest cases`);
}

function main() {
  if (process.argv.includes("--selftest")) return selftest();

  let appliedSql = "";
  for (const f of APPLIED) {
    if (!existsSync(f)) {
      console.error(
        `FAIL: ${f} is missing — the applied schema IS this gate's subject.`,
      );
      process.exit(1);
    }
    appliedSql += readFileSync(f, "utf8");
  }
  if (appliedSql.length < MIN_APPLIED_BYTES) {
    console.error(
      `FAIL: the applied schema is only ${appliedSql.length} bytes (floor ${MIN_APPLIED_BYTES}) — it was truncated or the wrong files were read.`,
    );
    process.exit(1);
  }
  const applied = definedFunctionsIn(appliedSql);

  // Where a pending name WILL come from, so the report names the migration.
  const pendingSource = new Map();
  if (existsSync(PENDING_DIR)) {
    for (const f of readdirSync(PENDING_DIR).sort()) {
      if (!f.endsWith(".sql")) continue;
      for (const fn of definedFunctionsIn(
        readFileSync(join(PENDING_DIR, f), "utf8"),
      )) {
        if (!applied.has(fn) && !pendingSource.has(fn))
          pendingSource.set(fn, f);
      }
    }
  }

  const files = [];
  // INV-VERIFY-002: floor EACH source tree before merging it. The old single
  // aggregate floor let a healthy backend tree conceal a missing edge tree (or
  // vice versa), which would certify RPC dependencies the gate never scanned.
  for (const [root, minFiles] of SCAN_ROOTS) {
    const rootFiles = walk(root, []);
    if (rootFiles.length < minFiles) {
      console.error(
        `FAIL: scanned only ${rootFiles.length} source files under ${root} ` +
          `(floor ${minFiles}) — that scan root is missing or the walk broke.`,
      );
      process.exit(1);
    }
    files.push(...rootFiles);
  }

  /** name -> the call sites that need it */
  const missing = new Map();
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const name of rpcNamesIn(src)) {
      if (applied.has(name)) continue;
      const line = src.slice(0, src.indexOf(`.rpc`)).split("\n").length;
      if (!missing.has(name)) missing.set(name, []);
      if (!missing.get(name).some((x) => x.startsWith(f))) {
        missing.get(name).push(`${f}:${line}`);
      }
    }
  }

  const names = [...missing.keys()].sort();
  if (process.argv.includes("--update")) {
    writeFileSync(BASELINE_FILE, `${JSON.stringify(names, null, 2)}\n`);
    console.log(`baseline updated -> ${names.length} pending RPC dependencies`);
    return;
  }

  let baseline = [];
  try {
    baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf8"));
  } catch {
    console.error(
      `FAIL: ${BASELINE_FILE} is missing or unparseable — seed it with --update.`,
    );
    process.exit(1);
  }

  const added = names.filter((n) => !baseline.includes(n));
  console.log(
    `applied-schema RPC deps: ${names.length} unapplied (baseline ${baseline.length}) over ${files.length} files`,
  );
  for (const n of names) {
    const src = pendingSource.get(n);
    console.log(
      `  PENDING ${n} — ${src ? `defined in ${PENDING_DIR}/${src}` : "defined in NO migration at all"} — called from ${missing.get(n)[0]}`,
    );
  }
  if (added.length) {
    console.error(
      "FAIL: new code depends on a database function production does not have:",
    );
    for (const n of added) {
      const src = pendingSource.get(n);
      console.error(
        `  ${n} — ${src ? `only in ${PENDING_DIR}/${src}` : "defined in NO migration"} — ${missing.get(n).join(", ")}`,
      );
    }
    console.error(
      "  Either apply the migration, or gate the call path until it is applied.",
    );
    process.exit(1);
  }
  const removed = baseline.filter((n) => !names.includes(n));
  if (removed.length) {
    console.log(
      `  RESOLVED since baseline: ${removed.join(", ")} — tighten with --update`,
    );
  }
  console.log("PASS");
}

main();
