#!/usr/bin/env node
/**
 * INV-VERIFY-023 — a test MUST NOT assert on a value its own double computed.
 *
 * R120: the bulk-import suite re-implemented `bulk-import-validate` inside its
 * own `invoke` mock and then asserted a `duplicates` field. The assertions
 * described the mock; the deployed function was never consulted. R117 found the
 * same shape in an RBAC suite. Gate `[33]` catches one instance of the class —
 * a portal suite that mocks the module under test — and nothing enforced the
 * rest. This check states the decidable core of the clause and enforces it on
 * every surface.
 *
 * Two rules, each narrow enough to be wrong only with a hand-written exemption:
 *
 *  RULE A — the module under test may not be mocked. Within one test file, a
 *  `jest.mock` / `vi.mock` (`doMock` too) whose factory does not use
 *  `importActual` may not stub the module the file also imports as its subject:
 *  the default export of a default-imported first-party module, or `default:`
 *  of a namespace-imported one. The suite then exercises its own stub. This is
 *  gate `[33]`'s rule with the population its doc comment assumed: the portal
 *  was the only surface it scanned.
 *
 *  RULE B — a function-invocation double may route on the name it is asked for;
 *  it may not branch on the request payload it is pretending to answer. An
 *  `invoke` double (an object member `invoke`, or a `mockImplementation`
 *  installed on one) whose `if` / ternary / `switch` inspects a payload field
 *  of its own argument is a second implementation of the subject's decisions —
 *  exactly the R120 shape. Routing (`if (name === 'bulk-import-validate')`) is
 *  the legitimate transport fake the clause protects, and stays legal.
 *
 * Not flagged, deliberately: a Prisma/raw-SQL or query-shaped fake that branches
 * on `op.table` / `query.sql` to answer a query it is asked for. That branch
 * answers the transport contract, not the subject's logic, and the repository
 * holds thousands of them; rule B only looks at `invoke` doubles and only at
 * branches that read a payload field.
 *
 * Population and floors (INV-VERIFY-002): each surface asserts its own floor, so
 * a missing or renamed root fails instead of certifying an empty walk. A surface
 * whose root is absent is a FAILED target, not a clean one.
 *
 * Usage:
 *   node scripts/check-test-double-reimplementation.mjs
 *   node scripts/check-test-double-reimplementation.mjs --selftest
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, normalize, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { findStaticImports } from "./check-portal-self-mocks.mjs";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Measured at introduction: 9,343 test files and 17,829 mock factories across
 * the three surfaces. The floors sit below those values so a renamed pattern or
 * a moved root fails the gate instead of reading as clean.
 */
const MIN_TEST_FILES = { "backend/src": 4000, "supabase/functions": 60, "apps/portal/src": 1500 };
const MIN_MOCK_FACTORIES = 1000;
const MIN_INVOKE_DOUBLES = 3;

const SURFACES = [
  { root: "backend/src", portal: false },
  { root: "supabase/functions", portal: false },
  { root: "apps/portal/src", portal: true },
];

const RESOLVE_EXTS = [".ts", ".tsx", ".mts", ".js", ".jsx"];

const TEST_FILE = /\.(?:test|spec)\.(?:ts|tsx)$|_test\.ts$/;
/** Test-support trees: the shared fixture an `invoke` double usually lives in. */
const TEST_SUPPORT = /(?:^|\/)(?:tests?|testing|fixtures|__fixtures__|support)\//;

/** Properties of a request payload. Reading one in a branch is re-implementation. */
const PAYLOAD_FIELDS = new Set([
  "args",
  "body",
  "data",
  "entries",
  "fields",
  "files",
  "ids",
  "input",
  "items",
  "lines",
  "params",
  "payload",
  "records",
  "rows",
  "values",
]);

function sourceFile(path, source) {
  return ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      walkFiles(path, out);
    } else if (entry.isFile()) out.push(normalize(path));
  }
  return out;
}

/** Resolve a first-party specifier (`./x`, `@/x`) to a source file, or null. */
export function resolveFirstParty(specifier, fromFile, portalRoot) {
  let base = null;
  if (specifier.startsWith("@/")) {
    if (!portalRoot) return null;
    base = resolve(portalRoot, specifier.slice(2));
  } else if (specifier.startsWith("./") || specifier.startsWith("../")) {
    base = resolve(dirname(fromFile), specifier);
  }
  if (!base) return null;
  for (const ext of ["", ...RESOLVE_EXTS]) {
    const candidate = base + ext;
    if (isRegularFile(candidate)) return normalize(candidate);
  }
  for (const ext of RESOLVE_EXTS) {
    const candidate = resolve(base, `index${ext}`);
    if (isRegularFile(candidate)) return normalize(candidate);
  }
  return null;
}

function isRegularFile(path) {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/**
 * Every `jest.mock` / `vi.mock` (`doMock` too) call whose factory body follows.
 *
 * Gate `[33]`'s scanner is `vi.`-only because the portal is the only surface it
 * scans; replaying that parser here would have made rule A blind to every
 * backend suite, which is exactly the hole this gate exists to close.
 */
export function findMockFactories(source) {
  const calls = [];
  const re = /\b(?:jest|vi)\s*\.\s*(?:mock|doMock)\s*\(\s*(['"])([^'"]+)\1/g;
  let match;
  while ((match = re.exec(source)) !== null) {
    const open = source.indexOf("(", match.index);
    let depth = 0;
    let end = -1;
    for (let index = open; index < source.length; index += 1) {
      const character = source[index];
      if (character === "(") depth += 1;
      else if (character === ")") {
        depth -= 1;
        if (depth === 0) {
          end = index;
          break;
        }
      }
    }
    if (end === -1) continue;
    calls.push({
      specifier: match[2],
      body: source.slice(open, end + 1),
      line: source.slice(0, match.index).split("\n").length,
    });
    re.lastIndex = end;
  }
  return calls;
}

/** True when a mock factory replaces the module's default export. */
function stubsDefault(factoryBody) {
  return /(^|[^A-Za-z0-9_$])default\s*:/.test(factoryBody);
}

/**
 * RULE A violations in one test file.
 * `imports` are the file's non-type static imports; `mocks` are its factories.
 */
export function selfMockViolations(source, file, portalRoot) {
  const imports = findStaticImports(source).filter(
    (entry) => entry.kind === "default" || entry.kind === "namespace",
  );
  const resolved = imports.map((entry) => ({
    ...entry,
    target: resolveFirstParty(entry.specifier, file, portalRoot),
  }));
  const violations = [];
  for (const call of findMockFactories(source)) {
    if (/\bimportActual\b/.test(call.body)) continue;
    const target = resolveFirstParty(call.specifier, file, portalRoot);
    if (!target) continue; // third-party dependency isolation
    const binding = resolved.find(
      (entry) => entry.specifier === call.specifier || (entry.target && entry.target === target),
    );
    if (!binding) continue;
    if (binding.kind === "namespace" && !stubsDefault(call.body)) continue;
    violations.push({
      rule: "A",
      file,
      line: call.line,
      detail: `mocks '${call.specifier}' (${binding.kind} import) — the module under test is replaced by the suite's own stub`,
    });
  }
  return violations;
}

/** The function a double member delegates to, or null when it is not a double. */
function doubleFunction(node) {
  const initializer = ts.isPropertyAssignment(node)
    ? node.initializer
    : ts.isVariableDeclaration(node)
      ? node.initializer
      : null;
  if (!initializer) return null;
  if (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)) return initializer;
  if (
    ts.isCallExpression(initializer) &&
    ts.isPropertyAccessExpression(initializer.expression) &&
    /^(mockImplementation|mockImplementationOnce)$/.test(initializer.expression.name.text) &&
    initializer.arguments.some((argument) => ts.isArrowFunction(argument) || ts.isFunctionExpression(argument))
  ) {
    return initializer.arguments.find(
      (argument) => ts.isArrowFunction(argument) || ts.isFunctionExpression(argument),
    );
  }
  return null;
}

function propertyName(node) {
  if (!node.name) return null;
  if (ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name)) return node.name.text;
  return null;
}

/** Member-access chains rooted at one of `params`, as arrays of property names. */
export function parameterChains(expression, params) {
  const chains = [];
  const visit = (node) => {
    if (
      (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) &&
      ts.isIdentifier(node.expression)
    ) {
      if (params.has(node.expression.text)) {
        const name = ts.isPropertyAccessExpression(node)
          ? node.name.text
          : ts.isStringLiteralLike(node.argument)
            ? node.argument.text
            : null;
        if (name) chains.push([node.expression.text, name]);
        return;
      }
    }
    const segments = chainSegments(node);
    if (segments && segments.length >= 2 && params.has(segments[0])) {
      chains.push(segments);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(expression);
  return chains;
}

/** Flatten `a.b.c` into ['a','b','c'] when rooted at an identifier. */
function chainSegments(node) {
  const parts = [];
  let current = node;
  while (ts.isPropertyAccessExpression(current)) {
    parts.unshift(current.name.text);
    current = current.expression;
  }
  if (!ts.isIdentifier(current)) return null;
  parts.unshift(current.text);
  return parts;
}

/** RULE B violations in one source file (test or shared test support). */
export function invokePayloadBranchViolations(source, file) {
  const sf = sourceFile(file, source);
  const violations = [];
  const visit = (node) => {
    const isInvokeMember =
      (ts.isPropertyAssignment(node) && propertyName(node) === "invoke") ||
      (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "invoke");
    if (isInvokeMember) {
      const fn = doubleFunction(node);
      if (fn) {
        const params = new Set(
          fn.parameters
            .map((parameter) => (ts.isIdentifier(parameter.name) ? parameter.name.text : null))
            .filter(Boolean),
        );
        if (params.size > 0) {
          const branch = findPayloadBranch(fn.body, params);
          if (branch) {
            violations.push({
              rule: "B",
              file,
              line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
              detail: `invoke double branches on the request payload (${branch}) — the double computes the answer the subject owns`,
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return violations;
}

/** The first branch condition inside `body` that reads a payload field, if any. */
function findPayloadBranch(body, params) {
  let hit = null;
  const visit = (node) => {
    if (hit) return;
    let condition = null;
    if (ts.isIfStatement(node)) condition = node.expression;
    else if (ts.isConditionalExpression(node)) condition = node.condition;
    else if (ts.isSwitchStatement(node)) condition = node.expression;
    if (condition) {
      for (const chain of parameterChains(condition, params)) {
        const payload = chain.slice(1).find((segment) => PAYLOAD_FIELDS.has(segment));
        if (payload) {
          hit = chain.join(".");
          return;
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(body);
  return hit;
}

/** Count of `invoke` double members in a file, for the corpus floor. */
export function invokeDoubleCount(source, file) {
  const sf = sourceFile(file, source);
  let count = 0;
  const visit = (node) => {
    const isInvokeMember =
      (ts.isPropertyAssignment(node) && propertyName(node) === "invoke") ||
      (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "invoke");
    if (isInvokeMember && doubleFunction(node)) count += 1;
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return count;
}

function scan() {
  const problems = [];
  const violations = [];
  const scanned = {};
  let mockFactories = 0;
  let invokeDoubles = 0;
  for (const surface of SURFACES) {
    const root = resolve(REPO_ROOT, surface.root);
    if (!existsSync(root)) {
      problems.push(`surface root ${surface.root} is missing — a removed target is never a pass`);
      continue;
    }
    const files = walkFiles(root);
    const testFiles = files.filter((file) => TEST_FILE.test(file));
    scanned[surface.root] = testFiles.length;
    if (testFiles.length < MIN_TEST_FILES[surface.root]) {
      problems.push(
        `${surface.root} scanned ${testFiles.length} test files, below the floor of ${MIN_TEST_FILES[surface.root]}`,
      );
    }
    for (const file of files) {
      const isTest = TEST_FILE.test(file);
      if (!isTest && !TEST_SUPPORT.test(relative(REPO_ROOT, file).split("\\").join("/"))) continue;
      const source = readFileSync(file, "utf8");
      if (isTest) {
        mockFactories += findMockFactories(source).length;
        violations.push(...selfMockViolations(source, file, surface.portal ? root : null));
      }
      invokeDoubles += invokeDoubleCount(source, file);
      violations.push(...invokePayloadBranchViolations(source, file));
    }
  }
  if (mockFactories < MIN_MOCK_FACTORIES) {
    problems.push(`only ${mockFactories} mock factories found, below the floor of ${MIN_MOCK_FACTORIES}`);
  }
  if (invokeDoubles < MIN_INVOKE_DOUBLES) {
    problems.push(`only ${invokeDoubles} invoke doubles found, below the floor of ${MIN_INVOKE_DOUBLES}`);
  }
  return { problems, violations, scanned, mockFactories, invokeDoubles };
}

function main() {
  if (process.argv.includes("--selftest")) return selftest();
  const { problems, violations, scanned, mockFactories, invokeDoubles } = scan();
  const summary = Object.entries(scanned)
    .map(([root, count]) => `${root}: ${count}`)
    .join(", ");
  console.log(`test files scanned (${summary}); mock factories: ${mockFactories}; invoke doubles: ${invokeDoubles}`);
  if (problems.length > 0) {
    console.error(`FAIL: ${problems.length} scan problem(s):`);
    for (const problem of problems) console.error(`  ${problem}`);
    process.exit(1);
  }
  if (violations.length > 0) {
    console.error(`FAIL: ${violations.length} test double(s) compute what the suite asserts:`);
    for (const violation of violations) {
      console.error(`  ${relative(REPO_ROOT, violation.file)}:${violation.line} [rule ${violation.rule}] ${violation.detail}`);
    }
    process.exit(1);
  }
  console.log("PASS: no suite mocks its own subject and no invoke double branches on the request payload.");
}

// ---------------------------------------------------------------------------
// Selftest — the classifier must be able to say NO (INV-VERIFY-001).
// ---------------------------------------------------------------------------
const SELFTEST = [
  {
    name: "rule A: a portal suite that mocks the page it renders is a violation",
    run: () => {
      const file = resolve(REPO_ROOT, "apps/portal/src/pages/platform/InvoiceManagement.test.tsx");
      const source = `import InvoiceManagement from '@/pages/platform/InvoiceManagement';
vi.mock('@/pages/platform/InvoiceManagement', () => ({ default: () => null }));
it('renders', () => { expect(InvoiceManagement).toBeTruthy(); });`;
      return selfMockViolations(source, file, resolve(REPO_ROOT, "apps/portal/src")).length === 1;
    },
  },
  {
    name: "rule A: a jest.mock self-mock in a backend suite is a violation",
    run: () => {
      const file = resolve(REPO_ROOT, "backend/src/common/x.spec.ts");
      const source = `import handler from '../serverless';
jest.mock('../serverless', () => ({ default: jest.fn() }));
it('describes its stub', () => { expect(handler).toBeTruthy(); });`;
      return selfMockViolations(source, file, null).length === 1;
    },
  },
  {
    name: "rule A: a named collaborator import beside the mock is legitimate",
    run: () => {
      const file = resolve(REPO_ROOT, "apps/portal/src/pages/platform/InvoiceManagement.test.tsx");
      const source = `import { listInvoices } from '@/lib/api/invoices';
vi.mock('@/lib/api/invoices', () => ({ listInvoices: vi.fn() }));
it('renders', () => { expect(listInvoices).toBeTruthy(); });`;
      return selfMockViolations(source, file, resolve(REPO_ROOT, "apps/portal/src")).length === 0;
    },
  },
  {
    name: "rule A: importActual keeps the real module in play",
    run: () => {
      const file = resolve(REPO_ROOT, "apps/portal/src/pages/x/X.test.tsx");
      const source = `import X from '@/pages/x/X';
vi.mock('@/pages/x/X', async () => ({ ...(await vi.importActual('@/pages/x/X')), extra: 1 }));
it('renders', () => { expect(X).toBeTruthy(); });`;
      return selfMockViolations(source, file, resolve(REPO_ROOT, "apps/portal/src")).length === 0;
    },
  },
  {
    name: "rule B: an invoke double that branches on the request body is a violation",
    run: () => {
      const source = `const client = {
  functions: {
    invoke: async (name, options) => {
      if (options.body.items.length > 3) return { data: { duplicates: [] }, error: null };
      return { data: { success: true }, error: null };
    },
  },
};`;
      return invokePayloadBranchViolations(source, resolve(REPO_ROOT, "apps/portal/src/x.test.ts")).length === 1;
    },
  },
  {
    name: "rule B: routing on the invoked function name is legitimate",
    run: () => {
      const source = `const client = {
  functions: {
    invoke: async (name) => {
      if (name === 'bulk-import-validate') return { data: { valid: true }, error: null };
      return { data: null, error: { message: 'undeclared fixture' } };
    },
  },
};`;
      return invokePayloadBranchViolations(source, resolve(REPO_ROOT, "backend/src/x.spec.ts")).length === 0;
    },
  },
  {
    name: "rule B: a mockImplementation installed on invoke is inspected too",
    run: () => {
      const source = `const invoke = jest.fn().mockImplementation((fn, opts) =>
  opts.payload.rows.length === 0
    ? { data: null, error: null }
    : { data: { duplicates: opts.payload.rows }, error: null },
);`;
      return invokePayloadBranchViolations(source, resolve(REPO_ROOT, "backend/src/x.spec.ts")).length === 1;
    },
  },
  {
    name: "rule B: a query-shaped fake branching on the table is not an invoke double",
    run: () => {
      const source = `const from = (table) => ({ select: () => { if (table === 'students') return data; return []; } });`;
      return invokePayloadBranchViolations(source, resolve(REPO_ROOT, "backend/src/x.spec.ts")).length === 0;
    },
  },
  {
    name: "the live corpus is above every floor and clean",
    run: () => {
      const result = scan();
      return result.problems.length === 0 && result.violations.length === 0;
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
