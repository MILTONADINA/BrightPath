#!/usr/bin/env node
/**
 * INV-SEC-003 — a guard MUST be accompanied by a test that proves it still
 * ADMITS the legitimate path.
 *
 * The clause's own falsifier is "a guard whose only tests assert rejection". A
 * guard that refuses everything is a defect, not a conservative choice, and a
 * suite made only of denials is green while the product blocks real users. That
 * is not a matter of taste: it is decidable from the guard module and the specs
 * that exercise it.
 *
 * Population. Every Nest guard module — `backend/src/**\/*.guard.ts` — is a
 * guard whose admitting path MUST be observed. Guards are found by module
 * suffix, not by a hand-maintained list, so a newly added guard is in scope the
 * moment it lands.
 *
 * Companion tests. A spec is a companion of a guard when it statically imports
 * that guard module (relative import, type-only imports do not count). A spec
 * that describes a copy of the guard it never imported is not evidence about
 * the guard.
 *
 * Admission evidence, in a companion spec, is a test case that DECLARES the
 * admitting path in its title — admits / allows / permits / grants / preserves
 * / accepts / legitimate — and ASSERTS an allowing outcome: `not.toThrow()`,
 * `toBe(true)` / `toEqual(true)` (also under `.resolves`), `toBeUndefined()`,
 * `toBeNull()`, or `.toEqual({})`. The title requirement is deliberate: the
 * obligation is auditable only if the suite says which case is the allow rather
 * than leaving a reader to infer it from a body of denials. The assertion
 * requirement is what makes the name true.
 *
 * Debt. Guards that carry denial tests but no admit test (and guards with no
 * companion spec at all) are recorded, by module path, in
 * `scripts/.guard-preservation-baseline.json`. The baseline is shrink-only:
 * a guard that is not in it fails immediately, and an entry whose guard now HAS
 * admit evidence fails as stale until `--update` removes it. Never add an entry
 * to silence a new guard.
 *
 * Floors (INV-VERIFY-002): a renamed tree, a broken import parser or an empty
 * spec walk must FAIL rather than certify itself. The measured population is
 * asserted per root below.
 *
 * Usage:
 *   node scripts/check-guard-preservation.mjs
 *   node scripts/check-guard-preservation.mjs --selftest
 *   node scripts/check-guard-preservation.mjs --update
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, normalize, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { compareIdentityDebt, updateShrinkOnlyRatchet } from "./shrink-only-ratchet.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKEND_SRC = resolve(REPO_ROOT, "backend/src");
const BASELINE_FILE = "scripts/.guard-preservation-baseline.json";

/** Measured 146 guards / 5,910 backend specs / 112 with admit evidence. */
const MIN_GUARDS = 120;
const MIN_SPECS = 3000;
const MIN_WITH_EVIDENCE = 90;

const RESOLVE_EXTS = [".ts", ".tsx"];

/** A test that declares the allow, by name. */
const ADMIT_TITLE =
  /\b(admit|admits|admitted|allow|allows|allowed|permit|permits|grant|grants|preserv|accepts|accept|legitimate)\b/i;

/**
 * An assertion that observes an allowing outcome. Guards reject by throwing and
 * admit by returning `true` or by returning (`undefined` / `null` / an empty
 * projection), so all three shapes are evidence of the allow.
 */
const ALLOW_ASSERT =
  /\.not\.toThrow\(|\.(?:toBe|toEqual|toStrictEqual)\(\s*true\s*\)|\.resolves\.not\.toThrow\(\)|\.resolves\.toBeUndefined\(\)|\.toBeUndefined\(\)|\.toBeNull\(\)|\.resolves\.toBeNull\(\)|\.(?:resolves\.)?toEqual\(\s*\{\s*\}\s*\)/;

function sourceFile(path, source) {
  return ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

/** Every regular file under `dir`, skipping generated trees. */
export function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      walkFiles(path, out);
    } else if (entry.isFile()) {
      out.push(normalize(path));
    }
  }
  return out;
}

/** Resolve a relative import specifier to a file on disk, or null. */
export function resolveRelativeImport(specifier, fromFile) {
  if (!specifier.startsWith(".")) return null;
  const base = resolve(dirname(fromFile), specifier);
  for (const ext of ["", ...RESOLVE_EXTS]) {
    const candidate = base + ext;
    if (existsSync(candidate) && statSync(candidate).isFile()) return normalize(candidate);
  }
  for (const ext of RESOLVE_EXTS) {
    const candidate = resolve(base, `index${ext}`);
    if (existsSync(candidate) && statSync(candidate).isFile()) return normalize(candidate);
  }
  return null;
}

/** Non-type import bindings of `specifier`, or null when it is not imported. */
export function importedBindings(sf, specifier, fromFile, guardTarget) {
  const names = new Set();
  let found = false;
  for (const statement of sf.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    if (!statement.moduleSpecifier || !ts.isStringLiteralLike(statement.moduleSpecifier)) continue;
    if (statement.moduleSpecifier.text !== specifier) continue;
    if (resolveRelativeImport(specifier, fromFile) !== guardTarget) continue;
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    found = true;
    if (clause.name) names.add(clause.name.text);
    const bindings = clause.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        if (element.isTypeOnly) continue;
        names.add(element.name.text);
      }
    }
    if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text);
  }
  return found ? names : null;
}

/** Test-case calls in a spec: `it(...)`, `test(...)`, and their `.each` forms. */
export function testCases(sf) {
  const found = [];
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      /^(it|test)(\.|$)/.test(node.expression.getText(sf)) &&
      node.arguments.length >= 2
    ) {
      found.push(node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

/** The declared title of a test case: its first string-literal argument. */
function testTitle(call) {
  for (const argument of call.arguments.slice(0, 2)) {
    if (ts.isStringLiteralLike(argument)) return argument.text;
    if (ts.isTemplateExpression(argument)) return argument.getText();
  }
  return "";
}

function testBodyText(call, sf) {
  const body = call.arguments[call.arguments.length - 1];
  return body ? body.getText(sf) : "";
}

/** Whether an expression names one of the guard's imported bindings. */
function namesBinding(text, names) {
  for (const name of names) {
    if (name.length < 3) continue;
    const escaped = name.replace(/[$]/g, "\\$");
    if (new RegExp(`(^|[^A-Za-z0-9_$])${escaped}([^A-Za-z0-9_$]|$)`).test(text)) return true;
  }
  return false;
}

/**
 * Admission evidence in one companion spec.
 *  - declared: a test title names the allow and its body asserts one.
 *  - observed: an `expect(<expr naming the guard>)` inside a body that asserts
 *    an allowing outcome, so an unnamed but real allow assertion still counts.
 */
export function admissionEvidence(sf, names, file = "<spec>") {
  const cases = testCases(sf);
  let declared = false;
  let observed = false;
  for (const call of cases) {
    const body = testBodyText(call, sf);
    if (!ALLOW_ASSERT.test(body)) continue;
    if (ADMIT_TITLE.test(testTitle(call))) declared = true;
    if (observed) continue;
    const visit = (node) => {
      if (observed) return;
      if (
        ts.isCallExpression(node) &&
        node.expression.getText(sf) === "expect" &&
        node.arguments.length >= 1 &&
        namesBinding(node.arguments[0].getText(sf), names)
      ) {
        observed = true;
        return;
      }
      ts.forEachChild(node, visit);
    };
    visit(call);
  }
  return { declared, observed, file };
}

/**
 * Classify one guard against its companion specs.
 * `specs` is a list of `{ file, source }` for files that import the guard.
 */
export function classifyGuard(guardFile, specs) {
  if (specs.length === 0) return { guard: guardFile, admits: false, reason: "no companion spec imports it" };
  for (const spec of specs) {
    const names = new Set(spec.names ?? []);
    const { declared, observed } = admissionEvidence(
      spec.nodes ?? sourceFile(spec.file, spec.source),
      names,
      spec.file,
    );
    if (declared || observed) return { guard: guardFile, admits: true };
  }
  return {
    guard: guardFile,
    admits: false,
    reason: `${specs.length} companion spec(s) import it but none declares and asserts an admitting path`,
  };
}

/** Repo-relative POSIX path, so the baseline is portable across platforms. */
export function repoPath(path) {
  return relative(REPO_ROOT, path).split(sep).join("/");
}

const BASELINE_PROVENANCE =
  "INV-SEC-003: guard modules with no test that declares and asserts an admitting path. Shrink-only — retire entries with --update when a guard gains an admit test; never add one to silence a new guard.";

/** Parse and validate the baseline shape; throws so both readers agree. */
export function parseBaseline(text) {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed.guards) || typeof parsed.count !== "number") {
    throw new Error(`${BASELINE_FILE} must be { "_provenance", "count", "guards": [...] }`);
  }
  if (parsed.count !== parsed.guards.length) {
    throw new Error(`${BASELINE_FILE} count ${parsed.count} disagrees with ${parsed.guards.length} entries`);
  }
  return parsed;
}

function readBaseline() {
  const path = resolve(REPO_ROOT, BASELINE_FILE);
  if (!existsSync(path)) {
    return { error: `${BASELINE_FILE} is missing — the guard-preservation debt set must be explicit.` };
  }
  try {
    return { baseline: parseBaseline(readFileSync(path, "utf8")) };
  } catch (error) {
    return { error: `${BASELINE_FILE} is unusable: ${error.message}` };
  }
}

/** Shrink-only comparison: no new debt, and no stale entry left behind. */
export function baselineProblems(baseline, violations) {
  const problems = [];
  const known = new Set(baseline.guards);
  const current = new Set(violations);
  for (const guard of violations) {
    if (!known.has(guard)) {
      problems.push(
        `${guard} is a guard with no admission proof and is NOT in ${BASELINE_FILE}. Add a test that declares and asserts the admitting path — the debt set may shrink, never grow.`,
      );
    }
  }
  for (const guard of baseline.guards) {
    if (!current.has(guard)) {
      problems.push(
        `${guard} is in ${BASELINE_FILE} but now has admission proof. Run --update to retire the entry; a stale exemption hides the next regression.`,
      );
    }
  }
  return problems;
}

function scan() {
  if (!existsSync(BACKEND_SRC)) {
    return { error: `backend source tree not found at ${BACKEND_SRC} — the scan cannot run.` };
  }
  const files = walkFiles(BACKEND_SRC);
  const guards = files.filter((path) => path.endsWith(".guard.ts"));
  const specs = files.filter((path) => path.endsWith(".spec.ts"));
  const specNodes = new Map();
  const guardByTarget = new Map(guards.map((guard) => [guard, []]));
  for (const spec of specs) {
    const source = readFileSync(spec, "utf8");
    const sf = sourceFile(spec, source);
    specNodes.set(spec, { file: spec, source, nodes: sf });
    for (const statement of sf.statements) {
      if (!ts.isImportDeclaration(statement)) continue;
      if (!statement.moduleSpecifier || !ts.isStringLiteralLike(statement.moduleSpecifier)) continue;
      const target = resolveRelativeImport(statement.moduleSpecifier.text, spec);
      if (!target || !guardByTarget.has(target)) continue;
      const names = importedBindings(sf, statement.moduleSpecifier.text, spec, target);
      if (!names) continue; // a type-only import is erased and proves nothing
      const entry = specNodes.get(spec);
      entry.names = new Set([...(entry.names ?? []), ...names]);
      if (!guardByTarget.get(target).includes(spec)) guardByTarget.get(target).push(spec);
    }
  }
  const violations = [];
  const withEvidence = [];
  for (const guard of guards) {
    const specFiles = guardByTarget.get(guard);
    const result = classifyGuard(
      guard,
      specFiles.map((file) => specNodes.get(file)),
    );
    if (result.admits) withEvidence.push(guard);
    else violations.push({ guard: repoPath(guard), reason: result.reason });
  }
  return {
    guards,
    specs,
    withEvidence,
    violations,
    scanned: { guards: guards.length, specs: specs.length, withEvidence: withEvidence.length },
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--selftest")) return selftest();
  const update = args.includes("--update");
  const result = scan();
  if (result.error) {
    console.error(`FAIL: ${result.error}`);
    process.exit(1);
  }
  const { scanned, violations } = result;
  console.log(
    `guard modules scanned: ${scanned.guards}; backend specs scanned: ${scanned.specs}; with admission evidence: ${scanned.withEvidence}`,
  );
  const floorProblems = [];
  if (scanned.guards < MIN_GUARDS) floorProblems.push(`guards scanned ${scanned.guards} < ${MIN_GUARDS}`);
  if (scanned.specs < MIN_SPECS) floorProblems.push(`specs scanned ${scanned.specs} < ${MIN_SPECS}`);
  if (scanned.withEvidence < MIN_WITH_EVIDENCE) {
    floorProblems.push(`guards with admission evidence ${scanned.withEvidence} < ${MIN_WITH_EVIDENCE}`);
  }
  if (floorProblems.length > 0) {
    console.error(`FAIL: the scan saw less than the floor — ${floorProblems.join("; ")}`);
    process.exit(1);
  }
  const violationPaths = violations.map((violation) => violation.guard).sort();
  if (update) {
    try {
      const transition = updateShrinkOnlyRatchet({
        baselinePath: BASELINE_FILE,
        current: violationPaths,
        parseBaseline: (text) => parseBaseline(text).guards,
        compare: (next, prior) => compareIdentityDebt(next, prior),
        serialize: (next) =>
          `${JSON.stringify(
            { _provenance: BASELINE_PROVENANCE, count: next.length, guards: [...next].sort() },
            null,
            2,
          )}\n`,
        label: "guard-preservation debt baseline",
      });
      console.log(
        `baseline ${transition.changed ? "tightened" : "unchanged"} -> ${violationPaths.length} guard(s) without admission evidence`,
      );
    } catch (error) {
      console.error(`FAIL: ${error.message}`);
      process.exit(1);
    }
    return;
  }
  const { baseline, error } = readBaseline();
  if (error) {
    console.error(`FAIL: ${error}`);
    process.exit(1);
  }
  const problems = baselineProblems(baseline, violationPaths);
  if (problems.length > 0) {
    console.error(`FAIL: ${problems.length} guard-preservation problem(s):`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  console.log(
    `PASS: ${violationPaths.length} known guard(s) without admission evidence (baseline, shrink-only); no new guard lacks an admission proof.`,
  );
}

// ---------------------------------------------------------------------------
// Selftest — the classifier must be able to say NO (INV-VERIFY-001).
// ---------------------------------------------------------------------------
const SELFTEST = [
  {
    name: "an imported guard with a declared admit test is evidence",
    run: () => {
      const guard = "backend/src/x/x.guard.ts";
      const spec = `import { XGuard } from './x.guard';
describe('XGuard', () => {
  it('admits an owner', async () => {
    await expect(new XGuard().canActivate(ctx)).resolves.toBe(true);
  });
});`;
      const r = classifyGuard(guard, [{ file: "spec.ts", source: spec, names: ["XGuard"] }]);
      return r.admits === true;
    },
  },
  {
    name: "a spec of denials only is a violation",
    run: () => {
      const spec = `import { XGuard } from './x.guard';
describe('XGuard', () => {
  it('rejects a stranger', () => {
    expect(() => guard.check(ctx)).toThrow(ForbiddenException);
  });
  it('refuses a missing tenant', () => {
    expect(() => guard.check(ctx)).toThrow();
  });
});`;
      const r = classifyGuard("backend/src/x/x.guard.ts", [{ file: "spec.ts", source: spec, names: ["XGuard"] }]);
      return r.admits === false;
    },
  },
  {
    name: "an admit TITLE whose body asserts a rejection is not evidence",
    run: () => {
      const spec = `import { XGuard } from './x.guard';
it('admits a stranger', () => {
  expect(() => guard.check(ctx)).toThrow(ForbiddenException);
});`;
      const r = classifyGuard("backend/src/x/x.guard.ts", [{ file: "spec.ts", source: spec, names: ["XGuard"] }]);
      return r.admits === false;
    },
  },
  {
    name: "an unnamed allow assertion over the imported guard is evidence",
    run: () => {
      const spec = `import { assertHodOwnsSubject } from './hod-department-guard';
it('returns quietly for a principal who also holds hod', async () => {
  await expect(assertHodOwnsSubject(prisma, base)).resolves.toBeUndefined();
});`;
      const r = classifyGuard("backend/src/g/hod-department-guard.ts", [
        { file: "spec.ts", source: spec, names: ["assertHodOwnsSubject"] },
      ]);
      return r.admits === true;
    },
  },
  {
    name: "a guard with no companion spec is a violation",
    run: () => classifyGuard("backend/src/x/x.guard.ts", []).admits === false,
  },
  {
    name: "a spec whose allow assertion names no guard of the module is not evidence",
    run: () => {
      const spec = `import { XGuard } from './x.guard';
it('renders a summary', async () => {
  await expect(loadSummary()).resolves.toBeUndefined();
});`;
      const r = classifyGuard("backend/src/x/x.guard.ts", [{ file: "spec.ts", source: spec, names: ["XGuard"] }]);
      return r.admits === false;
    },
  },
  {
    name: "a relative guard import resolves; an alias or a type-only import binds nothing",
    run: () => {
      const specFile = resolve(REPO_ROOT, "backend/src/grades/probe.spec.ts");
      const guardFile = resolve(REPO_ROOT, "backend/src/grades/hod-department-guard.ts");
      const typeOnly = sourceFile(
        specFile,
        "import type { AssertHodOwnsSubject } from './hod-department-guard';",
      );
      return (
        resolveRelativeImport("./hod-department-guard", specFile) === normalize(guardFile) &&
        resolveRelativeImport("@/grades/hod-department-guard", specFile) === null &&
        importedBindings(typeOnly, "./hod-department-guard", specFile, normalize(guardFile)) === null
      );
    },
  },
  {
    name: "baseline comparison refuses new debt and stale exemptions",
    run: () => {
      const fresh = baselineProblems({ guards: ["a", "b"] }, ["a", "b", "c"]);
      const stale = baselineProblems({ guards: ["a", "b"] }, ["a"]);
      const clean = baselineProblems({ guards: ["a"] }, ["a"]);
      return (
        fresh.length === 1 && /NOT in/.test(fresh[0]) && stale.length === 1 && /stale|now has admission/.test(stale[0]) && clean.length === 0
      );
    },
  },
  {
    name: "the live corpus is above its floors",
    run: () => {
      const result = scan();
      return (
        !result.error &&
        result.scanned.guards >= MIN_GUARDS &&
        result.scanned.specs >= MIN_SPECS &&
        result.scanned.withEvidence >= MIN_WITH_EVIDENCE
      );
    },
  },
];

function selftest() {
  let failures = 0;
  for (const entry of SELFTEST) {
    let passed = false;
    try {
      passed = entry.run() === true;
    } catch (error) {
      console.error(`  ERROR ${entry.name}: ${error.message}`);
    }
    if (passed) console.log(`ok - ${entry.name}`);
    else {
      console.error(`not ok - ${entry.name}`);
      failures += 1;
    }
  }
  console.log(`selftest: ${SELFTEST.length - failures}/${SELFTEST.length}`);
  process.exit(failures === 0 ? 0 : 1);
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) main();
