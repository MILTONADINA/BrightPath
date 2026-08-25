#!/usr/bin/env node

/**
 * INV-VERIFY-029 cross-surface async-test wait ratchet.
 *
 * A loop such as `for (i < 20 && !ready) await Promise.resolve()` is not a
 * timeout. Its elapsed duration changes with runner load, so it may pass in
 * isolation and fail in the full suite. The same applies to Dart
 * `Future.delayed`, timer promises, and scheduler-drain helpers. Tests waiting
 * for observable state must use the causal condition plus a monotonic deadline.
 * Unconditional event-queue drains remain permitted.
 *
 * The historical filename is retained because gate [50] is a public CI entry
 * point. The implementation covers every BrightPath test surface.
 *
 * Usage:
 *   node scripts/check-flutter-async-test-waits.mjs --selftest
 *   node scripts/check-flutter-async-test-waits.mjs
 *   node scripts/check-flutter-async-test-waits.mjs --print-baseline
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const REPOSITORY_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const BASELINE_PATH = path.join(
  REPOSITORY_ROOT,
  "scripts/.async-test-waits-baseline.json",
);

const JAVASCRIPT_TEST_RE = /(?:^|[._-])(?:spec|test)\.[cm]?[jt]sx?$/i;
const SURFACES = {
  backend: {
    root: "backend",
    language: "typescript",
    testPattern: JAVASCRIPT_TEST_RE,
    minimumTestFiles: 1400,
    minimumAsyncTestFiles: 1250,
  },
  portal: {
    root: "apps/portal",
    language: "typescript",
    testPattern: JAVASCRIPT_TEST_RE,
    minimumTestFiles: 2200,
    minimumAsyncTestFiles: 1750,
  },
  marketing: {
    root: "apps/marketing",
    language: "typescript",
    testPattern: JAVASCRIPT_TEST_RE,
    minimumTestFiles: 2,
    minimumAsyncTestFiles: 1,
  },
  edge: {
    root: "supabase/functions",
    language: "typescript",
    testPattern: /(?:_test|[._-](?:spec|test))\.ts$/i,
    minimumTestFiles: 250,
    minimumAsyncTestFiles: 200,
  },
  flutter: {
    root: "apps/flutter/test",
    language: "dart",
    testPattern: /_test\.dart$/i,
    // Preserve the pre-c511 Flutter corpus floor instead of silently replacing it.
    minimumTestFiles: 300,
    minimumAsyncTestFiles: 200,
  },
};

const EXCLUDED_DIRECTORIES = new Set([
  ".dart_tool",
  ".git",
  ".next",
  ".vite",
  "build",
  "coverage",
  "dist",
  "node_modules",
  "playwright-report",
  "test-results",
]);
const WAIT_HELPERS = new Set([
  "delay",
  "flushmicrotasks",
  "flushpromises",
  "nexteventloopturn",
  "nexttick",
  "pumpeventqueue",
  "setimmediate",
  "settimeout",
  "sleep",
  "tick",
]);
const FAKE_TIMER_HELPERS = new Set([
  "advancetimersbytimeasync",
  "advancetimerstonexttimerasync",
  "runalltimersasync",
  "runonlypendingtimersasync",
]);

function shortHash(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

function normalizeSnippet(value) {
  return value.replace(/\s+/g, " ").trim().slice(0, 500);
}

function walkTestFiles(directory, testPattern, output = []) {
  if (!existsSync(directory)) return output;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && EXCLUDED_DIRECTORIES.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walkTestFiles(absolute, testPattern, output);
    else if (entry.isFile() && testPattern.test(entry.name)) output.push(absolute);
    testPattern.lastIndex = 0;
  }
  return output;
}

function tsScriptKind(filePath) {
  if (/\.tsx$/i.test(filePath)) return ts.ScriptKind.TSX;
  if (/\.jsx$/i.test(filePath)) return ts.ScriptKind.JSX;
  if (/\.[cm]?js$/i.test(filePath)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

function unwrapTsExpression(node) {
  let current = node;
  while (
    current &&
    (ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isNonNullExpression(current) ||
      ts.isSatisfiesExpression?.(current))
  ) {
    current = current.expression;
  }
  return current;
}

function numericLikeTsExpression(node) {
  const value = unwrapTsExpression(node);
  return Boolean(
    value &&
      (ts.isNumericLiteral(value) ||
        (ts.isPrefixUnaryExpression(value) &&
          ts.isNumericLiteral(unwrapTsExpression(value.operand)))),
  );
}

function tsCounterName(initializer) {
  if (!initializer) return "";
  if (ts.isVariableDeclarationList(initializer)) {
    for (const declaration of initializer.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        declaration.initializer &&
        numericLikeTsExpression(declaration.initializer)
      ) {
        return declaration.name.text;
      }
    }
    return "";
  }
  if (
    ts.isBinaryExpression(initializer) &&
    initializer.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    ts.isIdentifier(unwrapTsExpression(initializer.left)) &&
    numericLikeTsExpression(initializer.right)
  ) {
    return unwrapTsExpression(initializer.left).text;
  }
  return "";
}

function tsIncrementMutatesCounter(incrementor, counter) {
  const value = unwrapTsExpression(incrementor);
  if (!value) return false;
  if (
    (ts.isPostfixUnaryExpression(value) || ts.isPrefixUnaryExpression(value)) &&
    (value.operator === ts.SyntaxKind.PlusPlusToken ||
      value.operator === ts.SyntaxKind.MinusMinusToken)
  ) {
    const operand = unwrapTsExpression(value.operand);
    return ts.isIdentifier(operand) && operand.text === counter;
  }
  if (ts.isBinaryExpression(value)) {
    const left = unwrapTsExpression(value.left);
    return (
      ts.isIdentifier(left) &&
      left.text === counter &&
      [
        ts.SyntaxKind.EqualsToken,
        ts.SyntaxKind.PlusEqualsToken,
        ts.SyntaxKind.MinusEqualsToken,
      ].includes(value.operatorToken.kind)
    );
  }
  return false;
}

function flattenTsConjunction(node, output = []) {
  const value = unwrapTsExpression(node);
  if (
    ts.isBinaryExpression(value) &&
    value.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  ) {
    flattenTsConjunction(value.left, output);
    flattenTsConjunction(value.right, output);
  } else if (value) {
    output.push(value);
  }
  return output;
}

function tsReferencesIdentifier(node, identifier) {
  let found = false;
  function visit(current) {
    if (found) return;
    if (ts.isIdentifier(current) && current.text === identifier) {
      found = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return found;
}

function tsHasNonCounterState(node, counter) {
  let found = false;
  function visit(current) {
    if (found) return;
    if (ts.isIdentifier(current) && current.text !== counter) {
      found = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return found;
}

function tsFixedCounterCondition(condition, counter) {
  const conjuncts = flattenTsConjunction(condition);
  if (conjuncts.length < 2) return false;
  const comparisons = new Set([
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsToken,
    ts.SyntaxKind.GreaterThanEqualsToken,
    ts.SyntaxKind.GreaterThanToken,
    ts.SyntaxKind.LessThanEqualsToken,
    ts.SyntaxKind.LessThanToken,
  ]);
  const boundIndex = conjuncts.findIndex(
    (part) =>
      ts.isBinaryExpression(part) &&
      comparisons.has(part.operatorToken.kind) &&
      tsReferencesIdentifier(part, counter),
  );
  return (
    boundIndex >= 0 &&
    conjuncts.some(
      (part, index) => index !== boundIndex && tsHasNonCounterState(part, counter),
    )
  );
}

function tsCalleeParts(expression) {
  const value = unwrapTsExpression(expression);
  if (ts.isIdentifier(value)) return ["", value.text.toLowerCase()];
  if (ts.isPropertyAccessExpression(value)) {
    const owner = normalizeSnippet(value.expression.getText()).toLowerCase();
    return [owner, value.name.text.toLowerCase()];
  }
  return ["", ""];
}

function tsPromiseConstructorUsesScheduler(expression) {
  const value = unwrapTsExpression(expression);
  if (
    !ts.isNewExpression(value) ||
    !ts.isIdentifier(value.expression) ||
    value.expression.text !== "Promise"
  ) return "";
  let scheduler = "";
  function visit(node) {
    if (scheduler) return;
    if (ts.isCallExpression(node)) {
      const [, name] = tsCalleeParts(node.expression);
      if (["queuemicrotask", "setimmediate", "settimeout", "nexttick"].includes(name)) {
        scheduler = `new-promise:${name}`;
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(value);
  return scheduler;
}

function tsSchedulerWait(awaitExpression) {
  const expression = unwrapTsExpression(awaitExpression.expression);
  const promiseScheduler = tsPromiseConstructorUsesScheduler(expression);
  if (promiseScheduler) return promiseScheduler;
  if (!ts.isCallExpression(expression)) return "";
  const [owner, name] = tsCalleeParts(expression.expression);
  if (
    owner === "promise" &&
    name === "resolve" &&
    (expression.arguments.length === 0 ||
      (expression.arguments.length === 1 &&
        ["undefined", "void 0"].includes(
          normalizeSnippet(expression.arguments[0].getText()).toLowerCase(),
        )))
  ) return "promise.resolve";
  if (WAIT_HELPERS.has(name)) return `helper:${name}`;
  if (["jest", "vi"].includes(owner) && FAKE_TIMER_HELPERS.has(name)) {
    return `${owner}:${name}`;
  }
  return "";
}

function scanTypeScriptSource(source, filePath) {
  const sourceFile = ts.createSourceFile(
    filePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    tsScriptKind(filePath),
  );
  const findings = [];
  let awaitSites = 0;
  function visit(node) {
    if (ts.isAwaitExpression(node)) awaitSites += 1;
    if (ts.isForStatement(node)) {
      const counter = tsCounterName(node.initializer);
      if (
        counter &&
        node.condition &&
        tsIncrementMutatesCounter(node.incrementor, counter) &&
        tsFixedCounterCondition(node.condition, counter)
      ) {
        const schedulers = [];
        function visitBody(current) {
          if (current !== node.statement && ts.isFunctionLike(current)) return;
          if (ts.isAwaitExpression(current)) {
            const scheduler = tsSchedulerWait(current);
            if (scheduler) schedulers.push(scheduler);
          }
          ts.forEachChild(current, visitBody);
        }
        visitBody(node.statement);
        if (schedulers.length > 0) {
          const start = node.getStart(sourceFile);
          findings.push({
            line: sourceFile.getLineAndCharacterOfPosition(start).line + 1,
            condition: normalizeSnippet(node.condition.getText(sourceFile)),
            scheduler: [...new Set(schedulers)].sort().join("+"),
            snippet: normalizeSnippet(
              source.slice(start, node.statement.getStart(sourceFile)),
            ),
          });
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return { findings, awaitSites };
}

function maskDartCommentsAndStrings(source) {
  const output = source.split("");
  let index = 0;
  let blockDepth = 0;
  let quote = "";
  let triple = false;
  const mask = (at) => {
    if (output[at] !== "\n" && output[at] !== "\r") output[at] = " ";
  };
  while (index < source.length) {
    if (blockDepth > 0) {
      if (source.startsWith("/*", index)) {
        mask(index++);
        mask(index++);
        blockDepth += 1;
      } else if (source.startsWith("*/", index)) {
        mask(index++);
        mask(index++);
        blockDepth -= 1;
      } else mask(index++);
      continue;
    }
    if (quote) {
      const delimiter = triple ? quote.repeat(3) : quote;
      if (source.startsWith(delimiter, index)) {
        for (let offset = 0; offset < delimiter.length; offset += 1) mask(index + offset);
        index += delimiter.length;
        quote = "";
        triple = false;
      } else if (!triple && source[index] === "\\") {
        mask(index++);
        if (index < source.length) mask(index++);
      } else mask(index++);
      continue;
    }
    if (source.startsWith("//", index)) {
      while (index < source.length && source[index] !== "\n") mask(index++);
    } else if (source.startsWith("/*", index)) {
      mask(index++);
      mask(index++);
      blockDepth = 1;
    } else if (["'", '"'].includes(source[index])) {
      quote = source[index];
      triple = source.startsWith(quote.repeat(3), index);
      const length = triple ? 3 : 1;
      for (let offset = 0; offset < length; offset += 1) mask(index + offset);
      index += length;
    } else index += 1;
  }
  return output.join("");
}

function matchingDelimiter(source, start, open, close) {
  let depth = 0;
  for (let index = start; index < source.length; index += 1) {
    if (source[index] === open) depth += 1;
    else if (source[index] === close && --depth === 0) return index;
  }
  return -1;
}

function splitForHeader(header) {
  const parts = [];
  let start = 0;
  let depth = 0;
  for (let index = 0; index < header.length; index += 1) {
    if ("([{".includes(header[index])) depth += 1;
    else if (")]}".includes(header[index])) depth -= 1;
    else if (header[index] === ";" && depth === 0) {
      parts.push(header.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(header.slice(start));
  return parts;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dartCounter(headerParts) {
  const match = headerParts[0].match(
    /(?:\b(?:final|int|var)\s+)?([A-Za-z_]\w*)\s*=\s*-?\d[\d_]*/,
  );
  if (!match) return "";
  const counter = match[1];
  const escaped = escapeRegExp(counter);
  return new RegExp(
    `(?:\\b${escaped}\\s*(?:\\+\\+|--|[+\\-]?=)|(?:\\+\\+|--)\\s*${escaped}\\b)`,
  ).test(headerParts[2])
    ? counter
    : "";
}

function dartFixedCounterCondition(condition, counter) {
  const conjuncts = condition.split("&&");
  if (conjuncts.length < 2) return false;
  const escaped = escapeRegExp(counter);
  const comparison = new RegExp(
    `(?:\\b${escaped}\\b\\s*(?:<|<=|>|>=|!=)|(?:<|<=|>|>=|!=)\\s*\\b${escaped}\\b)`,
  );
  const boundIndex = conjuncts.findIndex((part) => comparison.test(part));
  if (boundIndex < 0) return false;
  return conjuncts.some((part, index) => {
    if (index === boundIndex) return false;
    const identifiers = part.match(/[A-Za-z_]\w*/g) ?? [];
    return identifiers.some(
      (identifier) =>
        identifier !== counter &&
        !["false", "null", "true"].includes(identifier),
    );
  });
}

function dartStatementEnd(source, start) {
  const pairs = { "(": ")", "[": "]", "{": "}" };
  const stack = [];
  for (let index = start; index < source.length; index += 1) {
    if (pairs[source[index]]) stack.push(pairs[source[index]]);
    else if (stack.at(-1) === source[index]) stack.pop();
    else if (source[index] === ";" && stack.length === 0) return index;
  }
  return source.length;
}

function dartSchedulerWait(body) {
  const patterns = [
    [
      /await\s+Future(?:\s*<[^>]*>)?\s*\.\s*(delayed|value)\s*\(/,
      (match) => `future.${match[1]}`,
    ],
    [
      /await\s+(delay|flushMicrotasks|pumpEventQueue|sleep|tick)\s*\(/i,
      (match) => `helper:${match[1].toLowerCase()}`,
    ],
  ];
  for (const [pattern, label] of patterns) {
    const match = body.match(pattern);
    if (match) return label(match);
  }
  return "";
}

function scanDartSource(source) {
  const masked = maskDartCommentsAndStrings(source);
  const findings = [];
  const forPattern = /\bfor\s*\(/g;
  let match;
  while ((match = forPattern.exec(masked)) !== null) {
    const headerStart = masked.indexOf("(", match.index);
    const headerEnd = matchingDelimiter(masked, headerStart, "(", ")");
    if (headerEnd < 0) continue;
    const parts = splitForHeader(masked.slice(headerStart + 1, headerEnd));
    if (parts.length !== 3) continue;
    const counter = dartCounter(parts);
    if (!counter || !dartFixedCounterCondition(parts[1], counter)) continue;
    let bodyStart = headerEnd + 1;
    while (/\s/.test(masked[bodyStart] ?? "")) bodyStart += 1;
    const bodyEnd = masked[bodyStart] === "{"
      ? matchingDelimiter(masked, bodyStart, "{", "}")
      : dartStatementEnd(masked, bodyStart);
    if (bodyEnd < 0) continue;
    const body = masked.slice(bodyStart, bodyEnd + 1);
    const scheduler = dartSchedulerWait(body);
    if (!scheduler) continue;
    findings.push({
      line: source.slice(0, match.index).split("\n").length,
      condition: normalizeSnippet(parts[1]),
      scheduler,
      snippet: normalizeSnippet(source.slice(match.index, headerEnd + 1)),
    });
  }
  return {
    findings,
    awaitSites: (masked.match(/\bawait\b/g) ?? []).length,
  };
}

export function findFixedTurnConditionalWaits(
  source,
  language = "dart",
  filePath = language === "dart" ? "fixture_test.dart" : "fixture.test.ts",
) {
  return language === "dart"
    ? scanDartSource(source).findings
    : scanTypeScriptSource(source, filePath).findings;
}

function findingIdentity(surface, relativePath, finding) {
  const normalizedPath = relativePath.replaceAll(path.sep, "/");
  const semanticHash = shortHash(`${finding.condition}\0${finding.scheduler}`);
  return `${surface}|${normalizedPath}|${finding.scheduler}|${semanticHash}`;
}

function scanRepository() {
  const surfaces = {};
  const allFindings = [];
  for (const [surface, config] of Object.entries(SURFACES)) {
    const absoluteRoot = path.join(REPOSITORY_ROOT, config.root);
    const files = walkTestFiles(absoluteRoot, config.testPattern).sort();
    let asyncTestFiles = 0;
    let awaitSites = 0;
    let bytes = 0;
    const findings = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const relativePath = path.relative(REPOSITORY_ROOT, file).replaceAll(path.sep, "/");
      const result = config.language === "dart"
        ? scanDartSource(source)
        : scanTypeScriptSource(source, relativePath);
      bytes += statSync(file).size;
      awaitSites += result.awaitSites;
      if (result.awaitSites > 0) asyncTestFiles += 1;
      for (const finding of result.findings) {
        findings.push({
          surface,
          path: relativePath,
          identity: findingIdentity(surface, relativePath, finding),
          ...finding,
        });
      }
    }
    surfaces[surface] = {
      files: files.length,
      asyncTestFiles,
      awaitSites,
      bytes,
      findings,
    };
    allFindings.push(...findings);
  }
  return { surfaces, findings: allFindings };
}

function baselineDocument(scan) {
  const surfaces = {};
  for (const [surface, config] of Object.entries(SURFACES)) {
    surfaces[surface] = {
      root: config.root,
      minimum_test_files: config.minimumTestFiles,
      minimum_async_test_files: config.minimumAsyncTestFiles,
      finding_identities: scan.surfaces[surface].findings
        .map((finding) => finding.identity)
        .sort(),
    };
  }
  return {
    schema_version: 1,
    invariant: "INV-VERIFY-029",
    policy: "per-surface exact source-identity non-growth ratchet",
    surfaces,
  };
}

function validateBaseline(baseline) {
  const failures = [];
  if (baseline?.schema_version !== 1 || baseline?.invariant !== "INV-VERIFY-029") {
    return ["unsupported schema or invariant"];
  }
  const expectedSurfaces = Object.keys(SURFACES).sort();
  const actualSurfaces = Object.keys(baseline.surfaces ?? {}).sort();
  if (JSON.stringify(actualSurfaces) !== JSON.stringify(expectedSurfaces)) {
    failures.push(
      `surface set is ${actualSurfaces.join(",") || "empty"}; expected ${expectedSurfaces.join(",")}`,
    );
  }
  for (const [surface, config] of Object.entries(SURFACES)) {
    const entry = baseline.surfaces?.[surface];
    if (!entry) continue;
    if (entry.root !== config.root) failures.push(`${surface}: root must remain ${config.root}`);
    if (
      !Number.isInteger(entry.minimum_test_files) ||
      entry.minimum_test_files < config.minimumTestFiles
    ) {
      failures.push(
        `${surface}: test-file floor ${entry.minimum_test_files} is below ${config.minimumTestFiles}`,
      );
    }
    if (
      !Number.isInteger(entry.minimum_async_test_files) ||
      entry.minimum_async_test_files < config.minimumAsyncTestFiles
    ) {
      failures.push(
        `${surface}: async-test floor ${entry.minimum_async_test_files} is below ${config.minimumAsyncTestFiles}`,
      );
    }
    if (!Array.isArray(entry.finding_identities)) {
      failures.push(`${surface}: finding_identities must be an array`);
      continue;
    }
    const prefix = `${surface}|${config.root}/`;
    for (const identity of entry.finding_identities) {
      if (typeof identity !== "string" || !identity.startsWith(prefix)) {
        failures.push(`${surface}: identity is not bound to ${config.root}: ${identity}`);
      }
    }
  }
  return failures;
}

function assertCorpus(scan, baseline) {
  const failures = [];
  for (const surface of Object.keys(SURFACES)) {
    const actual = scan.surfaces[surface];
    const floors = baseline.surfaces[surface];
    if (actual.files < floors.minimum_test_files) {
      failures.push(
        `${surface}: ${actual.files} test files < independent floor ${floors.minimum_test_files}`,
      );
    }
    if (actual.asyncTestFiles < floors.minimum_async_test_files) {
      failures.push(
        `${surface}: ${actual.asyncTestFiles} async test files < independent floor ${floors.minimum_async_test_files}`,
      );
    }
  }
  return failures;
}

function multiset(values) {
  const result = new Map();
  for (const value of values) result.set(value, (result.get(value) ?? 0) + 1);
  return result;
}

function compareBaseline(scan, baseline) {
  const newFindings = [];
  const resolved = [];
  for (const surface of Object.keys(SURFACES)) {
    const expected = multiset(baseline.surfaces[surface].finding_identities);
    const currentFindings = scan.surfaces[surface].findings;
    const current = multiset(currentFindings.map((finding) => finding.identity));
    const byIdentity = new Map(
      currentFindings.map((finding) => [finding.identity, finding]),
    );
    for (const [identity, count] of current) {
      const extra = count - (expected.get(identity) ?? 0);
      for (let index = 0; index < extra; index += 1) {
        newFindings.push(byIdentity.get(identity));
      }
    }
    for (const [identity, count] of expected) {
      const missing = count - (current.get(identity) ?? 0);
      for (let index = 0; index < missing; index += 1) {
        resolved.push({ surface, identity });
      }
    }
  }
  return { newFindings, resolved };
}

function selftestBaseline() {
  let assertions = 0;
  const scan = {
    surfaces: Object.fromEntries(
      Object.keys(SURFACES).map((surface) => [surface, { findings: [] }]),
    ),
  };
  const baseline = {
    surfaces: Object.fromEntries(
      Object.entries(SURFACES).map(([surface, config]) => [
        surface,
        { finding_identities: [], root: config.root },
      ]),
    ),
  };
  const portalFinding = {
    identity: "portal|apps/portal/src/example.test.ts|promise.resolve|abc",
  };
  scan.surfaces.portal.findings = [portalFinding];
  if (compareBaseline(scan, baseline).newFindings.length !== 1) {
    throw new Error("selftest failed: a new Portal identity was not rejected");
  }
  assertions += 1;
  baseline.surfaces.portal.finding_identities = [portalFinding.identity];
  scan.surfaces.portal.findings = [];
  scan.surfaces.backend.findings = [{
    identity: "backend|backend/src/example.spec.ts|promise.resolve|abc",
  }];
  const comparison = compareBaseline(scan, baseline);
  if (comparison.newFindings.length !== 1 || comparison.resolved.length !== 1) {
    throw new Error("selftest failed: surface identities subsidized one another");
  }
  assertions += 1;
  return assertions;
}

function selftestCorpus() {
  const baseline = {
    surfaces: Object.fromEntries(
      Object.entries(SURFACES).map(([surface, config]) => [
        surface,
        {
          minimum_test_files: config.minimumTestFiles,
          minimum_async_test_files: config.minimumAsyncTestFiles,
        },
      ]),
    ),
  };
  let assertions = 0;
  for (const targetSurface of Object.keys(SURFACES)) {
    for (const [field, label] of [
      ["files", "test files"],
      ["asyncTestFiles", "async test files"],
    ]) {
      const scan = {
        surfaces: Object.fromEntries(
          Object.entries(SURFACES).map(([surface, config]) => [
            surface,
            {
              files: config.minimumTestFiles,
              asyncTestFiles: config.minimumAsyncTestFiles,
            },
          ]),
        ),
      };
      scan.surfaces[targetSurface][field] -= 1;
      const failures = assertCorpus(scan, baseline);
      if (
        failures.length !== 1 ||
        !failures[0].startsWith(`${targetSurface}:`) ||
        !failures[0].includes(label)
      ) {
        throw new Error(
          `selftest failed: ${targetSurface} ${label} floor was subsidized`,
        );
      }
      assertions += 1;
    }
  }
  return assertions;
}

function selftest() {
  const cases = [
    {
      name: "Dart braced fixed-turn Future.delayed is rejected",
      language: "dart",
      expected: 1,
      source: `
        for (var i = 0; i < 20 && !controller.ready; i++) {
          await Future<void>.delayed(Duration.zero);
        }
      `,
    },
    {
      name: "Dart single-statement fixed-turn Future.value is rejected",
      language: "dart",
      expected: 1,
      source: `for (var turn = 0; !ready && turn < maxTurns; turn++) await Future.value();`,
    },
    {
      name: "JS c511 single-statement Promise.resolve is rejected",
      language: "typescript",
      expected: 1,
      source: `for (let i = 0; i < 20 && loading; i++) await Promise.resolve();`,
    },
    {
      name: "TS timer delay with a retained turn bound is rejected",
      language: "typescript",
      expected: 1,
      source: `
        for (let attempt = 0; !ready && attempt < 12; attempt += 1) {
          await new Promise<void>((resolve) => setTimeout(resolve, 5));
        }
      `,
    },
    {
      name: "JS scheduler helper with a retained turn bound is rejected",
      language: "typescript",
      expected: 1,
      source: `for (let turn = 0; turn < turns && pending(); turn++) { await flushPromises(); }`,
    },
    {
      name: "unconditional JS event-queue drain is permitted",
      language: "typescript",
      expected: 0,
      source: `for (let i = 0; i < 20; i++) await Promise.resolve();`,
    },
    {
      name: "real monotonic JS deadline is permitted",
      language: "typescript",
      expected: 0,
      source: `
        while (!ready) {
          if (performance.now() >= deadline) throw new Error("timeout");
          await new Promise<void>((resolve) => setTimeout(resolve, 1));
        }
      `,
    },
    {
      name: "Promise.resolve of causal work is not a scheduler-only wait",
      language: "typescript",
      expected: 0,
      source: `for (let i = 0; i < 20 && pending; i++) await Promise.resolve(load());`,
    },
    {
      name: "comments, strings, regexes, and templates do not become code",
      language: "typescript",
      expected: 0,
      source: String.raw`
        const text = "for (let i=0; i<20 && ready; i++) await Promise.resolve()";
        const template = \`for (let i=0; i<20 && ready; i++) await Promise.resolve()\`;
        const expression = /await\\s+Promise\\.resolve/;
        // for (let i=0; i<20 && ready; i++) await Promise.resolve();
      `,
    },
    {
      name: "unconditional Dart event-queue drain is permitted",
      language: "dart",
      expected: 0,
      source: `for (var i = 0; i < 20; i++) await Future<void>.delayed(Duration.zero);`,
    },
    {
      name: "real monotonic Dart deadline is permitted",
      language: "dart",
      expected: 0,
      source: `
        while (!ready) {
          if (stopwatch.elapsed >= timeout) fail('timeout');
          await Future<void>.delayed(const Duration(milliseconds: 1));
        }
      `,
    },
  ];
  const failures = [];
  for (const testCase of cases) {
    const actual = findFixedTurnConditionalWaits(
      testCase.source,
      testCase.language,
      testCase.language === "dart" ? "fixture_test.dart" : "fixture.test.ts",
    ).length;
    if (actual !== testCase.expected) {
      failures.push(`${testCase.name}: expected ${testCase.expected}, got ${actual}`);
    }
  }
  let structuralAssertions = 0;
  try {
    structuralAssertions += selftestBaseline();
    structuralAssertions += selftestCorpus();
  } catch (error) {
    failures.push(error instanceof Error ? error.message : String(error));
  }
  if (failures.length > 0) {
    console.error("cross-surface async-test wait detector selftest: FAIL");
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log(
    `cross-surface async-test wait detector selftest: PASS (${cases.length + structuralAssertions} assertions)`,
  );
}

function printSummary(scan) {
  for (const surface of Object.keys(SURFACES)) {
    const result = scan.surfaces[surface];
    console.log(
      `${surface}: files=${result.files}, async-files=${result.asyncTestFiles}, await-sites=${result.awaitSites}, bytes=${result.bytes}, findings=${result.findings.length}`,
    );
  }
}

function main() {
  if (process.argv.includes("--selftest")) {
    selftest();
    return;
  }
  const scan = scanRepository();
  printSummary(scan);
  if (process.argv.includes("--print-baseline")) {
    console.log(JSON.stringify(baselineDocument(scan), null, 2));
    return;
  }
  if (!existsSync(BASELINE_PATH)) {
    console.error(
      `cross-surface async-test wait ratchet: FAIL (missing ${path.relative(REPOSITORY_ROOT, BASELINE_PATH)})`,
    );
    process.exit(1);
  }
  let baseline;
  try {
    baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8"));
  } catch (error) {
    console.error(
      `cross-surface async-test wait ratchet: FAIL (invalid baseline JSON: ${error instanceof Error ? error.message : error})`,
    );
    process.exit(1);
  }
  const baselineFailures = validateBaseline(baseline);
  if (baselineFailures.length > 0) {
    console.error("cross-surface async-test wait baseline: FAIL");
    for (const failure of baselineFailures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  const corpusFailures = assertCorpus(scan, baseline);
  if (corpusFailures.length > 0) {
    console.error("cross-surface async-test wait corpus floor: FAIL");
    for (const failure of corpusFailures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  const comparison = compareBaseline(scan, baseline);
  if (comparison.newFindings.length > 0) {
    console.error(
      `cross-surface async-test wait ratchet: FAIL (${comparison.newFindings.length} new finding(s))`,
    );
    for (const finding of comparison.newFindings) {
      console.error(
        `  ${finding.path}:${finding.line} [${finding.surface}/${finding.scheduler}] ${finding.snippet}`,
      );
      console.error(`    identity: ${finding.identity}`);
    }
    process.exit(1);
  }
  console.log(
    `cross-surface async-test wait ratchet: PASS (${scan.findings.length} frozen finding(s), ${comparison.resolved.length} resolved identity/identities)`,
  );
  if (comparison.resolved.length > 0) {
    console.log("baseline can be tightened with --print-baseline after review");
  }
}

main();
