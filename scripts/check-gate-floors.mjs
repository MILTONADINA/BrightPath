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
 *   node scripts/check-gate-floors.mjs --selftest path/to/copied-gate.py
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SCRIPT = 'scripts/ci-local-gates.sh';
const VERIFICATION_DOC = 'docs/audit/VERIFICATION.md';
const WORKFLOW_DIR = '.github/workflows';
const HOOK_DIR = '.claude/hooks';
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GATE_SOURCE_FLOORS = Object.freeze({
  total: 130,
  javascript: 70,
  python: 20,
  shell: 10,
  workflows: 20,
  hooks: 10,
});
// `git ls-files` / `git status --porcelain` enumerate the tree through a
// SUBPROCESS, which the original pattern could not see — gate [14a] walked
// 8,926 tracked paths that way and had no floor at all.
const WALKS =
  /(?:^|\n)[ \t]*(?:(?:if|elif)\s+!?\s*)?(?:(?:[A-Za-z_][A-Za-z0-9_]*=)?\$\(\s*)?find\s+|os\.walk\(|\breaddir(?:Sync)?\s*\(|glob\.glob|\bgrep -r|git ls-files|"ls-files"|git status --porcelain/;
const FLOORED = /require_files|scanned only|MIN_[A-Z0-9_]+|\bFLOORS\.[A-Za-z0-9_]+|files_scanned|scanned\s*(?:===?|<=?)\s*0|audited only|len\(candidates\) <|ROOTS_OK|CORPUS_OK|underscanned|\.length\s*(?:===?|<=?)\s*0|(?:[\w$.]*(?:files|count|scanned|sites|bytes|length)[\w$.]*)\s*\([^)]*\)\s*(?:<|<=|>|>=|===?|!==?)\s*(?:[1-9][0-9]*|[\w$.]*(?:min|floor)[\w$.]*)|(?:[\w$.]*(?:files|count|scanned|sites|bytes|length)[\w$.]*)\s*(?:<|<=|>|>=|===?|!==?)\s*(?:[1-9][0-9]*|[\w$.]*(?:min|floor)[\w$.]*)|\$[A-Za-z_][A-Za-z0-9_]*(?:count|files|scanned)[A-Za-z0-9_]*["']?\s+-(?:lt|le|gt|ge)\s+[1-9][0-9]*|\blen\s*\([^)]*\)\s*<=?\s*(?:[1-9][0-9]*|(?=[A-Za-z_])\w*(?:min|floor)\w*)\b(?![\w.])|len\s*\([^)]*\)\s*(?:==|<=)\s*0|assert(?:\.|_)?(?:equal|ok|greater)[^(]*\([^\n]*(?:length|len\()/i;
const FLOORED_MULTI = /assert\s+len\s*\(/i;
/** Gates that legitimately do not walk a tree are simply never flagged. */

const JAVASCRIPT_WALKS =
  /\breaddir(?:Sync)?\s*\(|\bglob(?:Sync)?\s*\(|\bexec(?:File)?Sync\s*\(\s*["'`]find\b|\bspawn(?:Sync)?\s*\(\s*["']find["']|\bwalk(?:Files?|Sources?|Tree)?\s*\(/;
const PYTHON_WALKS = /\bos\.walk\s*\(|\.rglob\s*\(|\bglob\.glob\s*\(/;
const SHELL_WALKS =
  /^[ \t]*(?:(?:if|elif)\s+!?\s*)?(?:[A-Za-z_][A-Za-z0-9_]*=\$\()?find\s+(?:["'$./A-Za-z_])/m;
const REFERENCE_PATH =
  /(?:^|[^A-Za-z0-9_.-])((?:scripts|\.claude\/hooks)\/[A-Za-z0-9_./-]+\.(?:mjs|js|cjs|py|sh))\b/g;
const RELATIVE_IMPORT =
  /(?:from\s+|import\s*\(|require\s*\()\s*['"](\.{1,2}\/[^'"]+)['"]/g;
const RESOLVABLE_EXTENSIONS = ['.mjs', '.js', '.cjs', '.py', '.sh'];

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
            /walk|collect|readdir|glob|find|grep|list/i.test(calleeName)) ||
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
  return WALKS.test(source) && !FLOORED.test(source) && !FLOORED_MULTI.test(source);
}

/**
 * Classify real filesystem enumeration in a delegated gate source. This is
 * deliberately language-aware: the old `find \S` pattern also matched prose
 * such as TypeScript's "Cannot find name", while missing async `readdir()`.
 */
export function sourceWalksTree(source, sourcePath) {
  const extension = extname(sourcePath);
  if (/\.(?:mjs|js|cjs)$/.test(extension)) return JAVASCRIPT_WALKS.test(source);
  if (extension === '.py') return PYTHON_WALKS.test(source);
  if (/\.(?:sh|ya?ml|md)$/.test(extension)) return SHELL_WALKS.test(source);
  return false;
}

export function sourceLacksAnyFloor(source, sourcePath) {
  return sourceWalksTree(source, sourcePath) && !FLOORED.test(source) && !FLOORED_MULTI.test(source);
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

function filesDirectlyUnder(directory, pattern) {
  const absolute = join(REPO_ROOT, directory);
  if (!existsSync(absolute) || !statSync(absolute).isDirectory()) return [];
  return readdirSync(absolute, { withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map((entry) => join(directory, entry.name));
}

function resolveReferencedSource(fromPath, specifier) {
  let candidate = relative(REPO_ROOT, resolve(REPO_ROOT, dirname(fromPath), specifier));
  if (extname(candidate)) return candidate;
  for (const extension of RESOLVABLE_EXTENSIONS) {
    if (existsSync(join(REPO_ROOT, candidate + extension))) return candidate + extension;
  }
  return candidate;
}

/**
 * Build the active verification corpus from its real entry points, then follow
 * explicit script paths and relative imports. This excludes dormant one-off
 * rewrite utilities while including Python/shell delegates, workflows, hooks,
 * and the canonical human-run battery.
 */
export function collectGateSources() {
  const queue = [
    SCRIPT,
    VERIFICATION_DOC,
    ...filesDirectlyUnder(WORKFLOW_DIR, /\.ya?ml$/),
    ...filesDirectlyUnder(HOOK_DIR, /\.(?:mjs|js|cjs|py|sh)$/),
  ];
  const sources = new Set();
  while (queue.length > 0) {
    const sourcePath = queue.shift().replace(/^\.\//, '');
    const absolute = join(REPO_ROOT, sourcePath);
    if (
      sources.has(sourcePath) ||
      !existsSync(absolute) ||
      !statSync(absolute).isFile()
    ) {
      continue;
    }
    sources.add(sourcePath);
    const source = readFileSync(absolute, 'utf8');

    REFERENCE_PATH.lastIndex = 0;
    let match;
    while ((match = REFERENCE_PATH.exec(source)) !== null) queue.push(match[1]);

    RELATIVE_IMPORT.lastIndex = 0;
    while ((match = RELATIVE_IMPORT.exec(source)) !== null) {
      queue.push(resolveReferencedSource(sourcePath, match[1]));
    }
  }
  return [...sources].sort();
}

function gateSourceCounts(sources) {
  return {
    total: sources.length,
    javascript: sources.filter((source) => /\.(?:mjs|js|cjs)$/.test(source)).length,
    python: sources.filter((source) => source.endsWith('.py')).length,
    shell: sources.filter((source) => source.endsWith('.sh')).length,
    workflows: sources.filter((source) => source.startsWith(`${WORKFLOW_DIR}/`)).length,
    hooks: sources.filter((source) => source.startsWith(`${HOOK_DIR}/`)).length,
  };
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
    name: 'async readdir is a delegated JavaScript tree walk',
    want: true,
    run: () => sourceLacksAnyFloor('const names = await readdir(ROOT);', 'gate.mjs'),
  },
  {
    name: 'Python rglob is a delegated tree walk',
    want: true,
    run: () => sourceLacksAnyFloor('files = list(root.rglob("*.py"))', 'gate.py'),
  },
  ...[
    ['a Python raise floor survives optimized execution', 'if len(results) < FLOOR_TREE_MIN:', false],
    ['an inclusive Python raise floor is accepted', 'if len(results) <= tree_floor:', false],
    ['a minimum identifier is accepted', 'if len(results) < minimum_size:', false],
    ['a floor identifier with a numeric prefix segment is accepted', 'if len(results) < x1floor2:', false],
    ['a positive literal floor is accepted', 'if len(results) < 1:', false],
    ['an inclusive positive literal floor is accepted', 'if len(results) <= 12:', false],
    ['an inclusive zero rejection remains accepted', 'if len(results) <= 0:', false],
    ['an exact zero rejection remains accepted', 'if len(results) == 0:', false],
    ['a Python tree walk without a floor is rejected', '', true],
    ['a negative-only Python rejection is not a floor', 'if len(results) < 0:', true],
    ['an unnamed threshold is not a floor', 'if len(results) < threshold:', true],
    ['a greater-than comparison is not a floor', 'if len(results) > FLOOR_TREE_MIN:', true],
    ['a greater-or-equal comparison is not a floor', 'if len(results) >= FLOOR_TREE_MIN:', true],
    ['an equality comparison is not a floor', 'if len(results) == FLOOR_TREE_MIN:', true],
    ['a fractional literal is not an integer floor', 'if len(results) < 0.5:', true],
    ['a fractional literal above one is not an integer floor', 'if len(results) < 1.5:', true],
    ['a negative literal is not a floor', 'if len(results) < -1:', true],
  ].map(([name, condition, want]) => ({
    name,
    want,
    run: () => sourceLacksAnyFloor(
      ['results = list(root.rglob("*.py"))', condition, '    raise RuntimeError("empty tree")'].join('\n'),
      'gate.py',
    ),
  })),
  {
    name: 'a workflow shell find is a delegated tree walk',
    want: true,
    run: () => sourceLacksAnyFloor('run: |\n  find apps/portal/src -type f', 'gate.yml'),
  },
  {
    name: 'a delegated walk with an explicit zero rejection is accepted',
    want: false,
    run: () =>
      sourceLacksAnyFloor(
        'const names = readdirSync(ROOT); if (names.length === 0) throw Error();',
        'gate.mjs',
      ),
  },
  {
    name: 'compiler prose containing find is not a shell tree walk',
    want: false,
    run: () => sourceWalksTree('echo "Cannot find name Widget"', 'workflow.yml'),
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

export function selftest(sourcePaths = []) {
  const failures = SELFTEST_CASES.flatMap((test) => {
    let got;
    try {
      got = test.run();
    } catch (error) {
      return [`${test.name} threw: ${error.message}`];
    }
    return got === test.want ? [] : [`${test.name}: expected ${test.want}, got ${got}`];
  });
  for (const sourcePath of sourcePaths) {
    if (sourceLacksAnyFloor(readFileSync(sourcePath, 'utf8'), sourcePath)) {
      failures.push(`${sourcePath}: tree walk has no non-empty floor`);
    }
  }
  return failures;
}

function main() {
  const selftestIndex = process.argv.indexOf('--selftest');
  const selftestFailures = selftest(selftestIndex < 0 ? [] : process.argv.slice(selftestIndex + 1));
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

  // INV-VERIFY-002: every verification-source family has its own floor, so one
  // healthy language/root cannot conceal a missing sibling tree.
  const gateSources = collectGateSources();
  const sourceCounts = gateSourceCounts(gateSources);
  const underscannedSources = Object.entries(GATE_SOURCE_FLOORS).filter(
    ([kind, floor]) => sourceCounts[kind] < floor,
  );
  if (underscannedSources.length > 0) {
    console.error(
      'FAIL: active verification-source corpus is underscanned:\n' +
        underscannedSources
          .map(
            ([kind, floor]) =>
              `  ${kind}: ${sourceCounts[kind]} source(s), floor ${floor}`,
          )
          .join('\n'),
    );
    process.exit(1);
  }
  const sourceWithoutFloors = gateSources.filter((sourcePath) =>
    sourceLacksAnyFloor(
      readFileSync(join(REPO_ROOT, sourcePath), 'utf8'),
      sourcePath,
    ),
  );
  const aggregateRootFloors = gateSources.filter(
    (sourcePath) =>
      /\.(?:mjs|js|cjs)$/.test(sourcePath) &&
      hasAggregateMultiRootWalk(readFileSync(join(REPO_ROOT, sourcePath), 'utf8')),
  );

  if (
    unfloored.length > 0 ||
    sourceWithoutFloors.length > 0 ||
    aggregateRootFloors.length > 0
  ) {
    if (unfloored.length > 0) {
      console.error(
        'FAIL: these gates walk the source tree but never assert they scanned it,\n' +
          '      so a missing or renamed directory would report PASS:\n' +
          unfloored.map((g) => `        [${g}]`).join('\n') +
          '\n      Add a require_files floor (or an equivalent count check).',
      );
    }
    if (sourceWithoutFloors.length > 0) {
      console.error(
        'FAIL: these active delegated sources walk a tree without proving a non-empty corpus:\n' +
          sourceWithoutFloors.map((sourcePath) => `        ${sourcePath}`).join('\n') +
          '\n      Add a source/block floor before the gate may certify the tree.',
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
    `PASS: all ${headers.length} gates parsed and ${gateSources.length} active gate sources ` +
      `scanned (${sourceCounts.javascript} JS, ${sourceCounts.python} Python, ` +
      `${sourceCounts.shell} shell, ${sourceCounts.workflows} workflows, ` +
      `${sourceCounts.hooks} hooks); every tree walk has a non-empty per-root floor`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();
