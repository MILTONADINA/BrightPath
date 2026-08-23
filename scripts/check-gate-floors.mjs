#!/usr/bin/env node
/**
 * Meta-gate: every gate in ci-local-gates.sh that walks the source tree must
 * assert it actually scanned something.
 *
 * A `find` or `grep -r` over a missing directory prints an error and returns
 * nothing, and "nothing found" is indistinguishable from "nothing wrong" — so
 * the gate certifies a tree it never read. This has now been fixed THREE times
 * on three different subsets: gates 1/2/4 first, then 3 and the backend
 * assertion-free ratchet, then 5/10/16. Each time the sweep covered the
 * instances that had been reported rather than all of them.
 *
 * So the rule is enforced mechanically instead of by another sweep: parse the
 * gate script, find every block that walks a tree, and fail if it has no floor.
 * Also inspect the JavaScript gate sources for the aggregate multi-root shape:
 * flattening `walk(root)` results and checking only the combined count lets one
 * healthy root conceal a missing sibling. That is not a floor for every tree
 * (INV-VERIFY-002), and fixing only the gate that exposed it would repeat the
 * instance-only failure forbidden by INV-VERIFY-013.
 *
 * Usage:
 *   node scripts/check-gate-floors.mjs
 *   node scripts/check-gate-floors.mjs --selftest
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const SCRIPT = 'scripts/ci-local-gates.sh';
const GATE_SOURCE_DIR = 'scripts';
const MIN_GATE_SOURCES = 50;
// `git ls-files` / `git status --porcelain` enumerate the tree through a
// SUBPROCESS, which the original pattern could not see — gate [14a] walked
// 8,926 tracked paths that way and had no floor at all.
const WALKS =
  /\bfind \S|os\.walk\(|readdirSync|glob\.glob|\bgrep -r|git ls-files|"ls-files"|git status --porcelain/;
const FLOORED =
  /require_files|scanned only|MIN_FILES|files_scanned|MIN_BLOCKS|MIN_TARGETS|MIN_COMPILED|scanned <|audited only|len\(candidates\) <|ROOTS_OK|CORPUS_OK/;
/** Gates that legitimately do not walk a tree are simply never flagged. */

export function hasAggregateMultiRootWalk(source) {
  // INV-VERIFY-002/011/013: regexing only expression-bodied callbacks let the
  // same aggregate floor return through `{ return walk(root); }`. Parse the
  // callback shape and reject collector flatMap/map+flat forms outright; the
  // explicit per-root loop is the auditable proof that validation precedes
  // merging.
  const sourceFile = ts.createSourceFile(
    'gate-source.mjs',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.JS,
  );
  let unsafe = false;

  function mentionsParameter(node, parameterNames) {
    let found = false;
    function visit(child) {
      if (ts.isIdentifier(child) && parameterNames.has(child.text)) {
        found = true;
        return;
      }
      if (!found) ts.forEachChild(child, visit);
    }
    visit(node);
    return found;
  }

  function containsCollectorCall(node, parameterNames, rootReceiver) {
    let found = false;
    function visit(child) {
      if (ts.isCallExpression(child)) {
        const passesRoot = child.arguments.some(
          (argument) => mentionsParameter(argument, parameterNames),
        );
        const calleeName = ts.isIdentifier(child.expression)
          ? child.expression.text
          : ts.isPropertyAccessExpression(child.expression)
            ? child.expression.name.text
            : '';
        // INV-VERIFY-011: `collectFiles(root)` is the same aggregate walk as
        // `walk(root)`. For a receiver explicitly naming roots/trees, any call
        // in the callback is conservatively treated as collection unless the
        // callback proves its own floor.
        if (
          (passesRoot &&
            /walk|collect|scan|files?|readdir|glob|find|grep|list/i.test(calleeName)) ||
          rootReceiver
        ) {
          found = true;
          return;
        }
      }
      if (!found) ts.forEachChild(child, visit);
    }
    visit(node);
    return found;
  }

  function callbackCollects(callback, receiver) {
    if (callback && ts.isIdentifier(callback)) return true;
    if (
      !callback ||
      (!ts.isArrowFunction(callback) && !ts.isFunctionExpression(callback))
    ) return false;
    const parameterNames = new Set(
      callback.parameters
        .map((parameter) => parameter.name)
        .filter(ts.isIdentifier)
        .map((parameter) => parameter.text),
    );
    const rootReceiver = /root|tree/i.test(receiver.getText(sourceFile));
    return containsCollectorCall(callback.body, parameterNames, rootReceiver);
  }

  function visit(node) {
    if (unsafe) return;
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'flatMap'
    ) {
      const callback = node.arguments[0];
      if (callbackCollects(callback, node.expression.expression)) {
        unsafe = true;
        return;
      }
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'reduce' &&
      callbackCollects(node.arguments[0], node.expression.expression)
    ) {
      unsafe = true;
      return;
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'flat' &&
      ts.isCallExpression(node.expression.expression) &&
      ts.isPropertyAccessExpression(node.expression.expression.expression) &&
      node.expression.expression.expression.name.text === 'map'
    ) {
      const mapCall = node.expression.expression;
      if (callbackCollects(mapCall.arguments[0], mapCall.expression.expression)) {
        unsafe = true;
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return unsafe;
}

export function lacksAnyFloor(source) {
  return WALKS.test(source) && !FLOORED.test(source);
}

/** Parse both top-level `hr; echo "[14]"` and indented sub-gate headers. */
export function gateHeadersIn(lines) {
  const headers = [];
  lines.forEach((line, index) => {
    const match = line.match(
      /^\s*(?:hr;\s*)?echo\s+["']\s*\[(\d+[a-z]?)\]/,
    );
    if (match) headers.push({ index, gate: match[1] });
  });
  return headers;
}

function walkJavaScriptSources(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist') continue;
      walkJavaScriptSources(path, out);
    } else if (/\.(?:mjs|js|cjs)$/.test(entry.name)) {
      out.push(path);
    }
  }
  return out;
}

const SELFTEST_CASES = [
  {
    name: 'an aggregate multi-root floor is rejected even when its total is non-empty',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        [
          "const ROOTS = ['edge', 'backend'];",
          'const files = ROOTS.',
          'flatMap((root) => walk(root));',
          'if (files.length < MIN_FILES) throw new Error("scanned only");',
        ].join('\n'),
      ),
  },
  {
    name: 'a direct walk callback cannot evade the aggregate detector',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        ["const ROOTS = ['edge', 'backend'];", 'const files = ROOTS.', 'flatMap(walk);'].join(
          '\n',
        ),
      ),
  },
  {
    name: 'a block-body callback cannot hide an aggregate-only floor',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        [
          "const ROOTS = ['edge', 'backend'];",
          'const files = ROOTS.flatMap((root) => { return walk(root); });',
          'if (files.length < MIN_FILES) throw new Error();',
        ].join('\n'),
      ),
  },
  {
    name: 'renaming walk to collectFiles cannot evade the detector',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        'const files = SCAN_ROOTS.flatMap((root) => collectFiles(root));',
      ),
  },
  {
    name: 'a readdirSync collector over DIRS is still a per-tree walk',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        'const files = DIRS.flatMap((dir) => readdirSync(dir));',
      ),
  },
  {
    name: 'a nested root argument cannot hide a readdirSync collector',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        'const files = DIRS.flatMap((dir) => readdirSync(join(BASE, dir)));',
      ),
  },
  {
    name: 'map followed by flat is the same aggregate collector',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        'const files = ROOTS.map((root) => walk(root)).flat();',
      ),
  },
  {
    name: 'reduce plus concat is the same aggregate collector',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        'const files = ROOTS.reduce((all, root) => all.concat(walk(root)), []);',
      ),
  },
  {
    name: 'even a block-body collector must use the explicit per-root loop',
    want: true,
    run: () =>
      hasAggregateMultiRootWalk(
        [
          "const ROOTS = ['edge', 'backend'];",
          'const files = ROOTS.flatMap((root) => {',
          '  const rootFiles = walk(root);',
          '  if (rootFiles.length < MIN_FILES) throw new Error("scanned only");',
          '  return rootFiles;',
          '});',
        ].join('\n'),
      ),
  },
  {
    name: 'a per-root floor followed by corpus preservation is accepted',
    want: false,
    run: () =>
      hasAggregateMultiRootWalk(
        [
          "const ROOTS = [['edge', 2], ['backend', 2]];",
          'const files = [];',
          'for (const [root, MIN_FILES] of ROOTS) {',
          '  const rootFiles = walk(root);',
          '  if (rootFiles.length < MIN_FILES) throw new Error("scanned only");',
          '  files.push(...rootFiles);',
          '}',
        ].join('\n'),
      ),
  },
  {
    name: 'a tree walk with no count floor is rejected',
    want: true,
    run: () => lacksAnyFloor('const names = readdirSync(ROOT);'),
  },
  {
    name: 'a tree walk with an explicit count floor is accepted',
    want: false,
    run: () =>
      lacksAnyFloor(
        'const names = readdirSync(ROOT); if (names.length < MIN_FILES) throw Error();',
      ),
  },
  {
    name: 'an indented sub-gate header is a real boundary',
    want: true,
    run: () =>
      gateHeadersIn([
        'hr; echo "[14] parent"',
        'echo "     [14a] CI audit"',
        'echo "     [14b] local audit"',
      ]).map(({ gate }) => gate).join(',') === '14,14a,14b',
  },
  {
    name: 'a prose reference to another gate is not a boundary',
    want: true,
    run: () =>
      gateHeadersIn(['echo "     Gate [11] covers the backend"']).length === 0,
  },
];

export function selftest() {
  return SELFTEST_CASES.flatMap((test) => {
    let got;
    try {
      got = test.run();
    } catch (error) {
      return [`${test.name} threw: ${error.message}`];
    }
    return got === test.want ? [] : [`${test.name}: expected ${test.want}, got ${got}`];
  });
}

function main() {
  const selftestFailures = selftest();
  if (selftestFailures.length > 0) {
    console.error('FAIL: gate-floor selftest failed —');
    selftestFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log(`PASS: gate-floor selftest — ${SELFTEST_CASES.length} shapes classified correctly`);
    return;
  }

  const lines = readFileSync(SCRIPT, 'utf8').split('\n');
  const headers = gateHeadersIn(lines);

  if (headers.length < 20) {
    console.error(
      `FAIL: parsed only ${headers.length} gate headers from ${SCRIPT} — the ` +
        `parser broke, and an empty parse must not report success.`,
    );
    process.exit(1);
  }

  const unfloored = [];
  headers.forEach((header, k) => {
    const end = k + 1 < headers.length ? headers[k + 1].index : lines.length;
    const body = lines.slice(header.index, end).join('\n');
    if (lacksAnyFloor(body)) unfloored.push(header.gate);
  });

  // INV-VERIFY-002: this meta-walk has its own non-empty source floor, so a
  // missing/renamed scripts tree cannot make the aggregate-shape sweep vacuous.
  const gateSources = walkJavaScriptSources(GATE_SOURCE_DIR).sort();
  if (gateSources.length < MIN_GATE_SOURCES) {
    console.error(
      `FAIL: scanned only ${gateSources.length} JavaScript gate sources under ` +
        `${GATE_SOURCE_DIR} (floor ${MIN_GATE_SOURCES}) — the meta-scan is vacuous.`,
    );
    process.exit(1);
  }
  const aggregateRootFloors = gateSources.filter((path) =>
    hasAggregateMultiRootWalk(readFileSync(path, 'utf8')),
  );

  if (unfloored.length > 0 || aggregateRootFloors.length > 0) {
    if (unfloored.length > 0) {
      console.error(
        'FAIL: these gates walk the source tree but never assert they scanned it,\n' +
          '      so a missing or renamed directory would report PASS:\n' +
          unfloored.map((g) => `        [${g}]`).join('\n') +
          '\n      Add a require_files floor (or an equivalent count check).',
      );
    }
    if (aggregateRootFloors.length > 0) {
      console.error(
        'FAIL: these sources flatten multiple tree walks before checking one aggregate\n' +
          '      count, so a healthy tree can conceal a missing sibling:\n' +
          aggregateRootFloors.map((path) => `        ${path}`).join('\n') +
          '\n      Assert a non-empty floor for EACH root before preserving its files ' +
          '(INV-VERIFY-002).',
      );
    }
    process.exit(1);
  }

  console.log(
    `PASS: all ${headers.length} gates parsed and ${gateSources.length} JavaScript ` +
      'gate sources scanned; every tree walk has a non-empty per-root floor',
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
