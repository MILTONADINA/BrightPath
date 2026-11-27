#!/usr/bin/env node
/**
 * INV-VERIFY-024 — source text is not a behavioural regression proof.
 *
 * Edge handler proofs have their own deep detector. This companion scans the
 * remaining product-test corpora: backend Jest, Portal/marketing TypeScript,
 * and Flutter. A production-source read is debt when the test asserts over its
 * text but neither invokes that exact subject nor feeds the text through an
 * imported production analyser.
 *
 * Legitimate repository-wide class checks and non-invokable topology checks
 * require an explicit, justified file-level marker:
 *
 *   // INV-VERIFY-024-CLASS: Enumerates every production adapter for one rule.
 *   // INV-VERIFY-024-TOPOLOGY: Verifies native build wiring unavailable in Dart.
 *
 * CLASS markers are accepted only for an enumerated dynamic source corpus.
 * TOPOLOGY markers are accepted only for native/configuration files or textual
 * import/export/registration/delegation wiring. A marker is never a generic
 * waiver for a fixed handler's `if (...)` spelling.
 *
 * Usage:
 *   node scripts/check-cross-surface-source-proofs.mjs
 *   node scripts/check-cross-surface-source-proofs.mjs --selftest
 *   node scripts/check-cross-surface-source-proofs.mjs --update
 */
import assert from "node:assert/strict";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import {
  basename,
  dirname,
  extname,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
} from "node:path";
import ts from "typescript";
import { updateShrinkOnlyRatchet } from "./shrink-only-ratchet.mjs";

const ROOT = normalize(resolve("."));
const BASELINE_FILE = "scripts/.cross-surface-source-proofs-baseline";
const SURFACE_NAMES = ["backend", "portal", "marketing", "flutter"];
const SKIP_DIRECTORIES = new Set([
  ".dart_tool",
  ".git",
  ".next",
  "build",
  "coverage",
  "dist",
  "node_modules",
]);

const SURFACES = {
  backend: {
    root: normalize(resolve("backend")),
    language: "typescript",
    test: (path) => /\.(?:spec|test)\.[cm]?[jt]sx?$/.test(path),
  },
  portal: {
    root: normalize(resolve("apps/portal")),
    language: "typescript",
    test: (path) => /\.(?:spec|test)\.[cm]?[jt]sx?$/.test(path),
  },
  marketing: {
    root: normalize(resolve("apps/marketing")),
    language: "typescript",
    test: (path) => /\.(?:spec|test)\.[cm]?[jt]sx?$/.test(path),
  },
  flutter: {
    root: normalize(resolve("apps/flutter/test")),
    language: "dart",
    test: (path) => /_test\.dart$/.test(path),
  },
};

const PRODUCTION_ROOTS = [
  normalize(resolve("backend/src")),
  normalize(resolve("apps/portal/src")),
  normalize(resolve("apps/marketing/src")),
  normalize(resolve("apps/flutter/lib")),
  normalize(resolve("apps/flutter/android")),
  normalize(resolve("apps/flutter/ios")),
];

const SOURCE_EXTENSIONS = new Set([
  ".c",
  ".cc",
  ".cpp",
  ".dart",
  ".gradle",
  ".h",
  ".java",
  ".js",
  ".jsx",
  ".kt",
  ".kts",
  ".m",
  ".mm",
  ".swift",
  ".ts",
  ".tsx",
]);
const NATIVE_CONFIG_NAMES = new Set([
  "AndroidManifest.xml",
  "Info.plist",
  "Podfile",
  "project.pbxproj",
]);
const ASSERTION_CALLS = new Set([
  "assert",
  "assertDeepEquals",
  "assertEquals",
  "assertFalse",
  "assertMatch",
  "assertNotEquals",
  "assertRejects",
  "assertStringIncludes",
  "expect",
  "expectLater",
]);
const READER_METHODS = new Set([
  "readFile",
  "readFileSync",
  "readTextFile",
  "readTextFileSync",
]);
const TEST_IMPORT_PATTERN = /(?:vitest|jest|node:test|flutter_test|test\.dart)/;

function inside(path, root) {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function displayPath(path) {
  const rel = relative(ROOT, path);
  return rel.startsWith("..") ? normalize(path) : normalize(rel);
}

function walkTests(surface) {
  const files = [];
  function walk(dir) {
    if (!existsSync(dir) || !statSync(dir).isDirectory()) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory() && SKIP_DIRECTORIES.has(entry.name)) continue;
      const path = normalize(join(dir, entry.name));
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && surface.test(path)) files.push(path);
    }
  }
  walk(surface.root);
  return files.sort();
}

function sourceFile(path, source) {
  return ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
}

function callName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return "";
}

function rootIdentifier(expression) {
  let node = expression;
  while (ts.isPropertyAccessExpression(node)) node = node.expression;
  return ts.isIdentifier(node) ? node.text : "";
}

function unwrap(expression) {
  let node = expression;
  while (
    node &&
    (ts.isAwaitExpression(node) ||
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isNonNullExpression(node) ||
      ts.isTypeAssertionExpression(node))
  ) {
    node = node.expression;
  }
  return node;
}

function initializersIn(ast) {
  const values = new Map();
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      values.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return values;
}

function staticString(expression, context, seen = new Set()) {
  const node = unwrap(expression);
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isIdentifier(node)) {
    if (node.text === "__dirname") return dirname(context.testPath);
    if (seen.has(node.text)) return null;
    const value = context.initializers.get(node.text);
    return value
      ? staticString(value, context, new Set([...seen, node.text]))
      : null;
  }
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const value = staticString(span.expression, context, seen);
      if (value === null) return null;
      text += value + span.literal.text;
    }
    return text;
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = staticString(node.left, context, seen);
    const right = staticString(node.right, context, seen);
    return left === null || right === null ? null : left + right;
  }
  if (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.expression.getText(context.ast) === "process" &&
    node.expression.name.text === "cwd"
  ) {
    return ROOT;
  }
  if (
    ts.isCallExpression(node) &&
    ["join", "resolve", "fileURLToPath"].includes(callName(node.expression))
  ) {
    if (callName(node.expression) === "fileURLToPath") {
      return node.arguments[0]
        ? staticString(node.arguments[0], context, seen)
        : null;
    }
    const parts = node.arguments.map((arg) => staticString(arg, context, seen));
    if (parts.some((part) => part === null)) return null;
    const strings = parts;
    if (callName(node.expression) === "resolve") {
      return normalize(resolve(...strings));
    }
    return normalize(join(...strings));
  }
  if (
    ts.isNewExpression(node) &&
    callName(node.expression) === "URL" &&
    node.arguments?.length
  ) {
    if (node.arguments[0].getText(context.ast) === "import.meta.url") {
      return context.testPath;
    }
    const fragment = staticString(node.arguments[0], context, seen);
    if (fragment === null) return null;
    let base = context.testPath;
    if (node.arguments[1]) {
      const rawBase = node.arguments[1].getText(context.ast);
      if (rawBase !== "import.meta.url") {
        const resolvedBase = staticString(node.arguments[1], context, seen);
        if (resolvedBase === null) return null;
        base = resolvedBase;
      }
    }
    return normalize(resolve(dirname(base), fragment));
  }
  if (ts.isPropertyAccessExpression(node) && node.name.text === "pathname") {
    return staticString(node.expression, context, seen);
  }
  return null;
}

function normalizedReadPath(value, testPath) {
  if (!value) return null;
  const withoutQuery = value.replace(/[?#].*$/, "");
  if (isAbsolute(withoutQuery)) return normalize(withoutQuery);
  if (withoutQuery.startsWith(".")) {
    return normalize(resolve(dirname(testPath), withoutQuery));
  }
  return normalize(resolve(ROOT, withoutQuery));
}

function normalizedDartReadPath(value) {
  if (!value) return null;
  const withoutQuery = value.replace(/[?#].*$/, "");
  return isAbsolute(withoutQuery)
    ? normalize(withoutQuery)
    : normalize(resolve("apps/flutter", withoutQuery));
}

function isTestPath(path) {
  return /(?:\.(?:spec|test)\.[cm]?[jt]sx?|_test\.dart)$/.test(path);
}

function isProductionSourcePath(path) {
  if (!path || isTestPath(path)) return false;
  const name = basename(path);
  if (!SOURCE_EXTENSIONS.has(extname(path)) && !NATIVE_CONFIG_NAMES.has(name)) {
    return false;
  }
  return PRODUCTION_ROOTS.some((root) => inside(path, root));
}

function moduleKey(path) {
  return normalize(path)
    .replace(/[?#].*$/, "")
    .replace(/\.(?:[cm]?[jt]sx?)$/, "")
    .replace(/[\\/]index$/, "");
}

function resolveImport(specifier, testPath, surfaceName) {
  const clean = specifier.replace(/[?#].*$/, "");
  if (clean.startsWith(".")) {
    return moduleKey(resolve(dirname(testPath), clean));
  }
  if (clean.startsWith("@/")) {
    const base =
      surfaceName === "marketing"
        ? resolve("apps/marketing/src")
        : resolve("apps/portal/src");
    return moduleKey(resolve(base, clean.slice(2)));
  }
  return null;
}

function fsBindings(ast) {
  const readers = new Set();
  const namespaces = new Set(["Deno"]);
  for (const statement of ast.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !/^(?:node:)?fs(?:\/promises)?$/.test(statement.moduleSpecifier.text)
    ) {
      continue;
    }
    const clause = statement.importClause;
    if (clause?.name) namespaces.add(clause.name.text);
    const bindings = clause?.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) {
      namespaces.add(bindings.name.text);
    } else if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        const imported = element.propertyName?.text ?? element.name.text;
        if (READER_METHODS.has(imported)) readers.add(element.name.text);
        if (imported === "promises") namespaces.add(element.name.text);
      }
    }
  }
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      callName(node.initializer.expression) === "require" &&
      node.initializer.arguments[0] &&
      ts.isStringLiteral(node.initializer.arguments[0]) &&
      /^(?:node:)?fs(?:\/promises)?$/.test(node.initializer.arguments[0].text)
    ) {
      if (ts.isIdentifier(node.name)) namespaces.add(node.name.text);
      if (ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if (!ts.isIdentifier(element.name)) continue;
          const imported =
            element.propertyName?.getText(ast) ?? element.name.text;
          if (READER_METHODS.has(imported)) readers.add(element.name.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return { readers, namespaces };
}

function isReaderCall(node, bindings) {
  if (!ts.isCallExpression(node)) return false;
  if (ts.isIdentifier(node.expression))
    return bindings.readers.has(node.expression.text);
  if (!ts.isPropertyAccessExpression(node.expression)) return false;
  return (
    READER_METHODS.has(node.expression.name.text) &&
    bindings.namespaces.has(rootIdentifier(node.expression.expression))
  );
}

function hasAssertion(ast) {
  let found = false;
  function visit(node) {
    if (found) return;
    if (ts.isCallExpression(node)) {
      const name = callName(node.expression);
      const root = rootIdentifier(node.expression);
      if (ASSERTION_CALLS.has(name) || root === "assert") {
        found = true;
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return found;
}

function productionImports(ast, testPath, surfaceName) {
  const bindings = new Map();
  const namespaces = new Map();
  for (const statement of ast.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.importClause?.isTypeOnly ||
      TEST_IMPORT_PATTERN.test(statement.moduleSpecifier.text)
    ) {
      continue;
    }
    const target = resolveImport(
      statement.moduleSpecifier.text,
      testPath,
      surfaceName,
    );
    if (!target) continue;
    const clause = statement.importClause;
    if (clause?.name) bindings.set(clause.name.text, target);
    const named = clause?.namedBindings;
    if (named && ts.isNamespaceImport(named)) {
      namespaces.set(named.name.text, target);
    } else if (named && ts.isNamedImports(named)) {
      for (const element of named.elements) {
        if (!element.isTypeOnly) bindings.set(element.name.text, target);
      }
    }
  }
  return { bindings, namespaces };
}

function invokedImportTargets(ast, imports) {
  const targets = new Set();
  const calls = [];
  function targetFor(expression) {
    if (ts.isIdentifier(expression))
      return imports.bindings.get(expression.text) ?? null;
    if (ts.isPropertyAccessExpression(expression)) {
      return (
        imports.namespaces.get(rootIdentifier(expression)) ??
        imports.bindings.get(rootIdentifier(expression)) ??
        null
      );
    }
    return null;
  }
  function visit(node) {
    if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
      const target = targetFor(node.expression);
      if (target) {
        targets.add(target);
        calls.push({ node, target });
      }
    } else if (
      ts.isJsxOpeningElement(node) ||
      ts.isJsxSelfClosingElement(node)
    ) {
      const target = targetFor(node.tagName);
      if (target) targets.add(target);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return { targets, calls };
}

function dynamicProductionIntent(source, argumentText) {
  const enumerates =
    /\b(?:readdirSync|globSync|walk|sourceFilesUnder|collect\w*SourceFiles|productionSources)\b/.test(
      source,
    );
  const parsesSource =
    /\b(?:createSourceFile|createProgram|getSourceFiles|addSourceFilesAtPaths)\b/.test(
      source,
    );
  const sourceSuffix =
    /\\\.[^\n/]*(?:tsx?|jsx?|dart)[^\n/]*\$|endsWith\(\s*['"]\.(?:ts|tsx|js|jsx|dart)['"]\s*\)|['"][^'"\n]+\.(?:ts|tsx|js|jsx|dart)['"]/.test(
      source,
    );
  const rootedArgument =
    /(?:SRC_ROOT|sourceRoot|portalSrc|production|handler|writer|module|file)/i.test(
      argumentText,
    );
  return (
    (enumerates && sourceSuffix && rootedArgument) ||
    (rootedArgument && sourceSuffix) ||
    (parsesSource && (enumerates || rootedArgument))
  );
}

function mappedFromStaticNonProduction(node, context) {
  let current = node.parent;
  while (
    current &&
    !ts.isArrowFunction(current) &&
    !ts.isFunctionExpression(current)
  ) {
    current = current.parent;
  }
  if (!current || !ts.isCallExpression(current.parent)) return false;
  const mapping = current.parent;
  if (
    !ts.isPropertyAccessExpression(mapping.expression) ||
    !["map", "flatMap"].includes(mapping.expression.name.text)
  ) {
    return false;
  }
  const receiver = unwrap(mapping.expression.expression);
  if (
    !ts.isArrayLiteralExpression(receiver) ||
    receiver.elements.length === 0
  ) {
    return false;
  }
  const values = receiver.elements.map((element) =>
    staticString(element, context),
  );
  return values.every((value) => {
    const target = normalizedReadPath(value, context.testPath);
    return value !== null && !isProductionSourcePath(target);
  });
}

function containsNode(root, wanted) {
  let found = false;
  function visit(node) {
    if (node === wanted) {
      found = true;
      return;
    }
    if (!found) ts.forEachChild(node, visit);
  }
  visit(root);
  return found;
}

function identifierNames(node) {
  const names = new Set();
  function visit(child) {
    if (ts.isIdentifier(child)) names.add(child.text);
    ts.forEachChild(child, visit);
  }
  visit(node);
  return names;
}

function markerInfo(source) {
  const markers = [];
  const pattern = /INV-VERIFY-024-(CLASS|TOPOLOGY):\s*([^\r\n*]+)/g;
  for (const match of source.matchAll(pattern)) {
    markers.push({ type: match[1].toLowerCase(), reason: match[2].trim() });
  }
  return markers;
}

function markerErrors(markers, occurrences, source) {
  const errors = [];
  const enumerates =
    /\b(?:readdirSync|globSync|walk|sourceFilesUnder|collect\w*SourceFiles|productionSources|Directory\s*\([^)]*\)\.list)\b/.test(
      source,
    );
  for (const marker of markers) {
    const words = marker.reason.split(/\s+/).filter(Boolean);
    if (
      marker.reason.length < 24 ||
      words.length < 4 ||
      /^(?:needed|legacy|temporary|test|topology|class)(?:\s|$)/i.test(
        marker.reason,
      )
    ) {
      errors.push(`${marker.type} marker has no specific justification`);
      continue;
    }
    if (
      marker.type === "class" &&
      (!enumerates || !occurrences.some((item) => item.dynamic))
    ) {
      errors.push(
        "CLASS marker does not enumerate a dynamic production corpus",
      );
    }
    if (
      marker.type === "topology" &&
      !occurrences.some((item) => isTopologyOccurrence(item, source))
    ) {
      errors.push(
        "TOPOLOGY marker does not assert wiring or native configuration",
      );
    }
  }
  return errors;
}

function isTopologyOccurrence(occurrence, source) {
  if (occurrence.targetPath) {
    const targetName = basename(occurrence.targetPath);
    if (
      NATIVE_CONFIG_NAMES.has(targetName) ||
      /\.(?:gradle|kt|kts|swift|m|mm|java)$/.test(occurrence.targetPath)
    ) {
      return true;
    }
  }
  return /(?:toContain|contains|toMatch|match)\s*\([\s\S]{0,120}?(?:import|export|delegat|register|module|route|provider|wiring|manifest)/i.test(
    source,
  );
}

function markerAllows(occurrence, markers, source) {
  return markers.some(
    (marker) =>
      (marker.type === "class" && occurrence.dynamic) ||
      (marker.type === "topology" && isTopologyOccurrence(occurrence, source)),
  );
}

function rawImportOccurrences(ast, context) {
  const rows = [];
  for (const statement of ast.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !/[?&]raw(?:$|&)|raw-loader!/.test(statement.moduleSpecifier.text)
    ) {
      continue;
    }
    const target = normalizedReadPath(
      statement.moduleSpecifier.text.replace(/^raw-loader!/, ""),
      context.testPath,
    );
    if (!isProductionSourcePath(target)) continue;
    const line =
      context.ast.getLineAndCharacterOfPosition(statement.getStart()).line + 1;
    rows.push({
      id: `raw:${line}`,
      line,
      node: statement,
      targetPath: target,
      dynamic: false,
      expression: statement.moduleSpecifier.text,
    });
  }
  return rows;
}

function analyzeTypeScriptSource(source, testPath, surfaceName) {
  const ast = sourceFile(testPath, source);
  const context = { ast, testPath, initializers: initializersIn(ast) };
  const bindings = fsBindings(ast);
  const occurrences = rawImportOccurrences(ast, context);
  let sequence = occurrences.length;

  function visit(node) {
    if (isReaderCall(node, bindings)) {
      const raw = node.arguments[0]
        ? staticString(node.arguments[0], context)
        : null;
      const target = normalizedReadPath(raw, testPath);
      const dynamic =
        raw === null &&
        !mappedFromStaticNonProduction(node, context) &&
        dynamicProductionIntent(source, node.arguments[0]?.getText(ast) ?? "");
      if (isProductionSourcePath(target) || dynamic) {
        const line =
          ast.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        occurrences.push({
          id: `read:${++sequence}:${line}`,
          line,
          node,
          targetPath: isProductionSourcePath(target) ? target : null,
          dynamic,
          expression: node.getText(ast),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);

  if (
    occurrences.length === 0 &&
    /\b(?:createProgram|addSourceFilesAtPaths)\s*\(/.test(source) &&
    /\b(?:getSourceFiles|sourceFilesUnder|SRC_ROOT|sourceRoot)\b/.test(source)
  ) {
    const at = source.search(/\b(?:createProgram|addSourceFilesAtPaths)\s*\(/);
    occurrences.push({
      id: "compiler-program",
      line: source.slice(0, at).split("\n").length,
      node: ast,
      targetPath: null,
      dynamic: true,
      expression: "compiler program source corpus",
    });
  }

  if (occurrences.length === 0 || !hasAssertion(ast)) {
    return { debt: [], exempt: [], companion: [], markerErrors: [] };
  }

  const imports = productionImports(ast, testPath, surfaceName);
  const invoked = invokedImportTargets(ast, imports);
  const readIdsByVariable = new Map();
  for (const [name, initializer] of context.initializers) {
    const ids = new Set();
    for (const occurrence of occurrences) {
      if (containsNode(initializer, occurrence.node)) ids.add(occurrence.id);
    }
    if (ids.size > 0) readIdsByVariable.set(name, ids);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, initializer] of context.initializers) {
      const ids = new Set(readIdsByVariable.get(name) ?? []);
      for (const dependency of identifierNames(initializer)) {
        for (const id of readIdsByVariable.get(dependency) ?? []) ids.add(id);
      }
      if (ids.size > (readIdsByVariable.get(name)?.size ?? 0)) {
        readIdsByVariable.set(name, ids);
        changed = true;
      }
    }
  }

  const fedToProduction = new Set();
  for (const { node } of invoked.calls) {
    for (const argument of node.arguments ?? []) {
      for (const occurrence of occurrences) {
        if (containsNode(argument, occurrence.node))
          fedToProduction.add(occurrence.id);
      }
      for (const name of identifierNames(argument)) {
        for (const id of readIdsByVariable.get(name) ?? [])
          fedToProduction.add(id);
      }
    }
  }

  const markers = markerInfo(source);
  const errors = markerErrors(markers, occurrences, source);
  if (errors.length > 0) {
    return { debt: [], exempt: [], companion: [], markerErrors: errors };
  }

  const debt = [];
  const exempt = [];
  const companion = [];
  for (const occurrence of occurrences) {
    const exactSubjectInvoked =
      occurrence.targetPath &&
      invoked.targets.has(moduleKey(occurrence.targetPath));
    if (exactSubjectInvoked || fedToProduction.has(occurrence.id)) {
      companion.push(occurrence);
    } else if (markerAllows(occurrence, markers, source)) {
      exempt.push(occurrence);
    } else {
      debt.push(occurrence);
    }
  }
  return { debt, exempt, companion, markerErrors: [] };
}

function dartStaticFiles(source) {
  const variables = new Map();
  const constructor =
    /\b(?:final|var|const)\s+(\w+)\s*=\s*File\s*\(\s*(['"])([^'"\r\n]+)\2\s*\)/g;
  for (const match of source.matchAll(constructor)) {
    variables.set(match[1], normalizedDartReadPath(match[3]));
  }
  return variables;
}

function dartProductionImports(source) {
  return [
    ...source.matchAll(/import\s+['"]package:brightpath\/([^'"]+)['"]/g),
  ].map((match) => moduleKey(resolve("apps/flutter/lib", match[1])));
}

function localDartFunctions(source) {
  return new Set(
    [
      ...source.matchAll(
        /^(?:[\w<>?, ]+\s+)?(\w+)\s*\([^;]*\)\s*(?:async\s*)?\{/gm,
      ),
    ].map((match) => match[1]),
  );
}

function readDartProduction(path) {
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

// Public top-level functions and classes a Dart production library declares.
function dartDeclaredSymbols(productionSource) {
  const symbols = new Set();
  for (const line of productionSource.split(/\r?\n/)) {
    if (/^(?:import|export|part|library)\b/.test(line)) continue;
    const declared =
      /^(?:(?:abstract|base|final|interface|sealed|mixin)\s+)*class\s+([A-Za-z]\w*)/.exec(
        line,
      ) ?? /^(?:\w[\w<>?,\[\] ]*\s+)?([A-Za-z]\w*)\s*(?:<[^>()]*>)?\s*\(/.exec(line);
    if (declared) symbols.add(declared[1]);
  }
  return symbols;
}

// Comments become blanks and string literals become '' so neither can supply
// a call, a brace or a `skip:` argument.
function dartStripTrivia(text) {
  return text.replace(
    /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g,
    (match) => (match.startsWith("/") ? " " : "''"),
  );
}

function dartMatching(text, open) {
  const closers = { "(": ")", "{": "}", "[": "]" };
  const stack = [];
  for (let at = open; at < text.length; at++) {
    const char = text[at];
    if (closers[char]) stack.push(closers[char]);
    else if (char === ")" || char === "}" || char === "]") {
      if (stack.pop() !== char) return -1;
      if (stack.length === 0) return at;
    }
  }
  return -1;
}

// test/testWidgets/group calls with their callback body and skip state. A
// skip argument other than `false` marks the call (and, for a group, every
// call inside it) as not run.
function dartTestCalls(text) {
  const calls = [];
  for (const match of text.matchAll(/(?<![\w$.])(test|testWidgets|group)\s*\(/g)) {
    const open = match.index + match[0].length - 1;
    const close = dartMatching(text, open);
    if (close < 0) continue;
    const args = text.slice(open + 1, close);
    const brace = args.indexOf("{");
    const arrow = args.indexOf("=>");
    let body;
    let tail;
    if (brace >= 0 && (arrow < 0 || brace < arrow)) {
      const end = dartMatching(args, brace);
      if (end < 0) continue;
      body = args.slice(brace + 1, end);
      tail = args.slice(end + 1);
    } else {
      body = arrow >= 0 ? args.slice(arrow + 2) : "";
      tail = args;
    }
    calls.push({
      kind: match[1],
      start: open,
      end: close,
      body,
      skipped: /\bskip\s*:(?!\s*false\b)/.test(tail),
    });
  }
  return calls;
}

// The part of a test body that can run: `if (false)` branches are removed and
// everything after a top-level `return` is dropped.
function dartLiveCode(body) {
  let live = body;
  for (let found = live.search(/\bif\s*\(\s*false\s*\)/); found >= 0; ) {
    const after = live.indexOf(")", found) + 1;
    const next = live.slice(after).search(/\S/) + after;
    const end =
      live[next] === "{" ? dartMatching(live, next) : live.indexOf(";", next);
    live = live.slice(0, found) + live.slice(end < 0 ? live.length : end + 1);
    found = live.search(/\bif\s*\(\s*false\s*\)/);
  }
  let depth = 0;
  for (let at = 0; at < live.length; at++) {
    const char = live[at];
    if ("({[".includes(char)) depth++;
    else if (")}]".includes(char)) depth--;
    else if (
      depth === 0 &&
      /^return\b/.test(live.slice(at)) &&
      !/[\w$.]/.test(live[at - 1] ?? "")
    ) {
      return live.slice(0, at);
    }
  }
  return live;
}

// Symbols of the subject callable unprefixed through its own import: an
// `as` prefix, a `show` list or a `hide` list narrow the set, and a name the
// test declares itself shadows the import.
function dartCallableSubjectSymbols(source, targetPath, productionSource) {
  const declared = dartDeclaredSymbols(productionSource);
  declared.delete("main");
  const local = new Set([
    ...localDartFunctions(source),
    ...[...source.matchAll(/^(?:\w+\s+)*class\s+(\w+)/gm)].map((m) => m[1]),
  ]);
  const callable = new Set();
  const statement =
    /import\s+['"]package:brightpath\/([^'"]+)['"]([^;]*);/g;
  for (const match of source.matchAll(statement)) {
    if (moduleKey(resolve("apps/flutter/lib", match[1])) !== moduleKey(targetPath))
      continue;
    const clause = match[2];
    if (/\bas\s+\w+/.test(clause)) continue;
    const names = (keyword) => {
      const list = new RegExp(`\\b${keyword}\\s+([\\w\\s,]+)`).exec(clause);
      return list ? new Set(list[1].split(/[\s,]+/).filter(Boolean)) : null;
    };
    const show = names("show");
    const hide = names("hide");
    for (const symbol of declared) {
      if (show && !show.has(symbol)) continue;
      if (hide?.has(symbol)) continue;
      if (!local.has(symbol)) callable.add(symbol);
    }
  }
  return callable;
}

// INV-VERIFY-024 exact-subject rule: the read file is itself imported as a
// production library and one of its own public declarations is called, in
// live code, inside a test that runs and asserts. Calls to symbols declared
// elsewhere (prefixed, member or shadowed names), an uncalled import, calls in
// comments or strings, in helpers, after `return`, under `if (false)` or in a
// skipped test or group do not count.
function dartExactSubjectInvoked(source, occurrence, imports, readProduction) {
  if (!occurrence.targetPath) return false;
  if (!imports.includes(moduleKey(occurrence.targetPath))) return false;
  const productionSource = readProduction(occurrence.targetPath);
  if (productionSource === null) return false;
  const symbols = dartCallableSubjectSymbols(
    source,
    occurrence.targetPath,
    productionSource,
  );
  if (symbols.size === 0) return false;
  const calls = dartTestCalls(dartStripTrivia(source));
  for (const call of calls) {
    if (call.kind === "group" || call.skipped) continue;
    const inSkippedGroup = calls.some(
      (group) =>
        group.kind === "group" &&
        group.skipped &&
        group.start < call.start &&
        group.end > call.end,
    );
    if (inSkippedGroup) continue;
    const live = dartLiveCode(call.body);
    if (!/(?<![\w$.])expect(?:Later)?\s*\(/.test(live)) continue;
    for (const symbol of symbols) {
      if (new RegExp(`(?<![\\w$.])${symbol}\\s*(?:<[^>()]*>)?\\s*\\(`).test(live)) {
        return true;
      }
    }
  }
  return false;
}

function analyzeDartSource(source, testPath, readProduction = readDartProduction) {
  if (!/\bexpect(?:Later)?\s*\(/.test(source)) {
    return { debt: [], exempt: [], companion: [], markerErrors: [] };
  }
  const variables = dartStaticFiles(source);
  const occurrences = [];
  let sequence = 0;
  const direct =
    /File\s*\(\s*(['"])([^'"\r\n]+)\1\s*\)\s*\.\s*readAsString(?:Sync)?\s*\(/g;
  for (const match of source.matchAll(direct)) {
    const target = normalizedDartReadPath(match[2]);
    if (!isProductionSourcePath(target)) continue;
    occurrences.push({
      id: `dart:${++sequence}`,
      index: match.index,
      line: source.slice(0, match.index).split("\n").length,
      targetPath: target,
      dynamic: false,
      expression: match[0],
      variable: null,
    });
  }
  const variableRead = /\b(\w+)\s*\.\s*readAsString(?:Sync)?\s*\(/g;
  for (const match of source.matchAll(variableRead)) {
    const target = variables.get(match[1]);
    if (!isProductionSourcePath(target)) continue;
    occurrences.push({
      id: `dart:${++sequence}`,
      index: match.index,
      line: source.slice(0, match.index).split("\n").length,
      targetPath: target,
      dynamic: false,
      expression: match[0],
      variable: match[1],
    });
  }
  if (
    occurrences.length === 0 &&
    /Directory\s*\([^)]*\)\.list(?:Sync)?\s*\(/.test(source) &&
    /readAsString(?:Sync)?\s*\(/.test(source) &&
    /(?:endsWith\(\s*['"]\.dart['"]|\\\.dart[^\n/]*\$)/.test(source)
  ) {
    const at = source.search(/readAsString(?:Sync)?\s*\(/);
    occurrences.push({
      id: "dart:dynamic",
      index: at,
      line: source.slice(0, at).split("\n").length,
      targetPath: null,
      dynamic: true,
      expression: "dynamic Dart source corpus",
      variable: null,
    });
  }
  if (occurrences.length === 0) {
    return { debt: [], exempt: [], companion: [], markerErrors: [] };
  }

  const imports = dartProductionImports(source);
  const localFunctions = localDartFunctions(source);
  const companionIds = new Set();
  if (imports.length > 0) {
    for (const occurrence of occurrences) {
      const prefix = source.slice(
        Math.max(0, occurrence.index - 160),
        occurrence.index,
      );
      const enclosing = /(\w+)\s*\(\s*$/.exec(prefix)?.[1];
      if (
        enclosing &&
        !localFunctions.has(enclosing) &&
        !["expect", "expectLater", "contains", "File"].includes(enclosing)
      ) {
        companionIds.add(occurrence.id);
      }
    }
  }

  const markers = markerInfo(source);
  const errors = markerErrors(markers, occurrences, source);
  if (errors.length > 0) {
    return { debt: [], exempt: [], companion: [], markerErrors: errors };
  }
  const debt = [];
  const exempt = [];
  const companion = [];
  for (const occurrence of occurrences) {
    if (companionIds.has(occurrence.id)) companion.push(occurrence);
    else if (markerAllows(occurrence, markers, source)) exempt.push(occurrence);
    // Narrow rescue: only a site no marker already admits is re-examined.
    else if (
      dartExactSubjectInvoked(source, occurrence, imports, readProduction)
    ) {
      companion.push(occurrence);
    } else debt.push(occurrence);
  }
  return { debt, exempt, companion, markerErrors: [] };
}

function analyzeTestSource(source, path, surfaceName, language) {
  return language === "dart"
    ? analyzeDartSource(source, path)
    : analyzeTypeScriptSource(source, path, surfaceName);
}

function analyzeRepository() {
  const result = {};
  for (const surfaceName of SURFACE_NAMES) {
    const surface = SURFACES[surfaceName];
    const files = walkTests(surface);
    const debt = {};
    const details = [];
    const exemptions = [];
    const companions = [];
    const errors = [];
    for (const path of files) {
      const source = readFileSync(path, "utf8");
      if (
        surface.language === "typescript" &&
        !/(?:node:fs|from\s+['"]fs|require\(\s*['"](?:node:)?fs|readTextFile|[?&]raw|raw-loader|createProgram|addSourceFilesAtPaths)/.test(
          source,
        )
      ) {
        continue;
      }
      if (
        surface.language === "dart" &&
        !/readAsString(?:Sync)?\s*\(/.test(source)
      ) {
        continue;
      }
      const analysis = analyzeTestSource(
        source,
        path,
        surfaceName,
        surface.language,
      );
      const shown = displayPath(path);
      if (analysis.debt.length > 0) {
        debt[shown] = analysis.debt.length;
        for (const item of analysis.debt)
          details.push({ path: shown, ...item });
      }
      for (const item of analysis.exempt)
        exemptions.push({ path: shown, ...item });
      for (const item of analysis.companion)
        companions.push({ path: shown, ...item });
      for (const error of analysis.markerErrors)
        errors.push(`${shown}: ${error}`);
    }
    result[surfaceName] = {
      testFileCount: files.length,
      debt,
      details,
      exemptions,
      companions,
      markerErrors: errors,
    };
  }
  return result;
}

function validateBaseline(value) {
  if (!value || value.schema_version !== 1 || !value.surfaces) return null;
  for (const name of SURFACE_NAMES) {
    const surface = value.surfaces[name];
    if (
      !surface ||
      !Number.isInteger(surface.minimum_test_files) ||
      surface.minimum_test_files < 1 ||
      !surface.debt_files ||
      Array.isArray(surface.debt_files) ||
      Object.values(surface.debt_files).some(
        (count) => !Number.isInteger(count) || count < 1,
      )
    ) {
      return null;
    }
  }
  return value;
}

function compareToBaseline(current, baseline) {
  const floors = [];
  const regressions = [];
  const resolved = [];
  for (const name of SURFACE_NAMES) {
    const now = current[name];
    const prior = baseline.surfaces[name];
    if (now.testFileCount < prior.minimum_test_files) {
      floors.push({
        surface: name,
        current: now.testFileCount,
        floor: prior.minimum_test_files,
      });
    }
    const paths = new Set([
      ...Object.keys(now.debt),
      ...Object.keys(prior.debt_files),
    ]);
    for (const path of paths) {
      const currentCount = now.debt[path] ?? 0;
      const baselineCount = prior.debt_files[path] ?? 0;
      if (currentCount > baselineCount) {
        regressions.push({
          surface: name,
          path,
          current: currentCount,
          baseline: baselineCount,
        });
      } else if (currentCount < baselineCount) {
        resolved.push({
          surface: name,
          path,
          current: currentCount,
          baseline: baselineCount,
        });
      }
    }
  }
  return { floors, regressions, resolved };
}

function updatedBaseline(current, prior = null) {
  return {
    schema_version: 1,
    clause: "INV-VERIFY-024",
    note: "Per-file source-only proof debt may only decrease; every test corpus is independently floored.",
    surfaces: Object.fromEntries(
      SURFACE_NAMES.map((name) => [
        name,
        {
          minimum_test_files: Math.max(
            prior?.surfaces[name]?.minimum_test_files ?? 0,
            current[name].testFileCount,
          ),
          debt_files: Object.fromEntries(
            Object.entries(current[name].debt).sort(([left], [right]) =>
              left.localeCompare(right),
            ),
          ),
        },
      ]),
    ),
  };
}

function fixturePath(surface, name) {
  const roots = {
    backend: resolve("backend/src/__source_proof_selftest__"),
    portal: resolve("apps/portal/src/tests/__source_proof_selftest__"),
    marketing: resolve("apps/marketing/src/__source_proof_selftest__"),
    flutter: resolve("apps/flutter/test/__source_proof_selftest__"),
  };
  return normalize(join(roots[surface], name));
}

function runSelftest() {
  let cases = 0;
  function check(name, fn) {
    fn();
    cases += 1;
  }

  const badHandler = `
    import { readFileSync } from 'node:fs';
    import { join } from 'node:path';
    const source = readFileSync(join(__dirname, 'handler.ts'), 'utf8');
    it('keeps the guard', () => expect(source).toContain('if (authorized)'));
  `;
  check("R124 backend trigger is debt", () => {
    const result = analyzeTypeScriptSource(
      badHandler,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 1);
  });
  check("an uncalled import cannot launder source text", () => {
    const result = analyzeTypeScriptSource(
      `import { handle } from './handler';\n${badHandler}`,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 1);
    assert.equal(result.companion.length, 0);
  });
  check("invoking the exact subject makes text additional", () => {
    const result = analyzeTypeScriptSource(
      `
        import { readFileSync } from 'node:fs';
        import { handle } from './handler';
        const source = readFileSync(new URL('./handler.ts', import.meta.url), 'utf8');
        it('behaves', () => { expect(handle()).toBe('denied'); expect(source).toContain('if'); });
      `,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 0);
    assert.equal(result.companion.length, 1);
  });
  check("type-only imports are not behavioural calls", () => {
    const result = analyzeTypeScriptSource(
      `import type { Handler } from './handler';\n${badHandler}`,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 1);
  });
  check("JSON artifacts are outside production-source scope", () => {
    const result = analyzeTypeScriptSource(
      `import { readFileSync } from 'node:fs'; const x=readFileSync('openapi.json','utf8'); it('x',()=>expect(x).toContain('paths'));`,
      fixturePath("backend", "artifact.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 0);
  });
  check("a valid enumerated CLASS marker is explicit exemption", () => {
    const result = analyzeTypeScriptSource(
      `
        // INV-VERIFY-024-CLASS: Enumerates every production adapter for the forbidden call shape.
        import { readFileSync, readdirSync } from 'node:fs';
        const files = readdirSync(SRC_ROOT).filter((f) => f.endsWith('.ts'));
        it('class',()=>{ for(const file of files) expect(readFileSync(file,'utf8')).not.toContain('unsafe('); });
      `,
      fixturePath("backend", "class.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 0);
    assert.equal(result.exempt.length, 1);
  });
  check("a vague marker fails closed", () => {
    const result = analyzeTypeScriptSource(
      `// INV-VERIFY-024-TOPOLOGY: needed\n${badHandler}`,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.markerErrors.length, 1);
  });
  check("a handler conditional cannot masquerade as topology", () => {
    const result = analyzeTypeScriptSource(
      `// INV-VERIFY-024-TOPOLOGY: Verifies this handler retains its important conditional branch.\n${badHandler}`,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.markerErrors.length, 1);
  });
  check("native wiring accepts a justified TOPOLOGY marker", () => {
    const result = analyzeDartSource(
      `
        // INV-VERIFY-024-TOPOLOGY: Verifies native application delegate wiring unavailable to Dart runtime tests.
        import 'dart:io'; import 'package:flutter_test/flutter_test.dart';
        void main(){ test('wiring',(){ final s=File('ios/Runner/AppDelegate.swift').readAsStringSync(); expect(s, contains('registerPlugin')); }); }
      `,
      fixturePath("flutter", "native_test.dart"),
    );
    assert.equal(result.debt.length, 0);
    assert.equal(result.exempt.length, 1);
  });
  check("Dart source-only condition is debt", () => {
    const result = analyzeDartSource(
      `import 'dart:io'; import 'package:flutter_test/flutter_test.dart'; void main(){test('x',(){final s=File('lib/handler.dart').readAsStringSync(); expect(s, contains('if (ready)'));});}`,
      fixturePath("flutter", "handler_test.dart"),
    );
    assert.equal(result.debt.length, 1);
  });
  check("Dart production analyser consumes source behaviourally", () => {
    const result = analyzeDartSource(
      `import 'dart:io'; import 'package:brightpath/core/analyser.dart'; import 'package:flutter_test/flutter_test.dart'; void main(){test('x',(){final v=analyse(File('lib/handler.dart').readAsStringSync()); expect(v, isTrue);});}`,
      fixturePath("flutter", "handler_test.dart"),
    );
    assert.equal(result.debt.length, 0);
    assert.equal(result.companion.length, 1);
  });
  const dartSubject = normalizedDartReadPath("lib/core/privacy.dart");
  const dartOther = normalizedDartReadPath("lib/core/other.dart");
  const dartProduction = (path) =>
    path === dartSubject
      ? "import 'other.dart';\nexport 'other.dart';\nvoid applyPrivacy(Options o) {\n  if (o.on) o.on = false;\n}\nclass PrivacyGate {}\nvoid _hidden() {}\n"
      : path === dartOther
        ? "bool otherCheck() => true;\n"
        : null;
  const dartSubjectTest = (imports, body) =>
    `import 'dart:io'; ${imports} import 'package:flutter_test/flutter_test.dart';
     void main(){ test('x',(){ ${body} final s=File('lib/core/privacy.dart').readAsStringSync(); expect(s, contains('o.on = false')); }); }`;
  check("Dart exact-subject invocation makes text additional", () => {
    const result = analyzeDartSource(
      dartSubjectTest(
        "import 'package:brightpath/core/privacy.dart';",
        "final o=Options(); applyPrivacy(o); expect(o.on, isFalse);",
      ),
      fixturePath("flutter", "privacy_test.dart"),
      dartProduction,
    );
    assert.equal(result.debt.length, 0);
    assert.equal(result.companion.length, 1);
  });
  check("Dart import of the subject that is never called is debt", () => {
    const result = analyzeDartSource(
      dartSubjectTest("import 'package:brightpath/core/privacy.dart';", ""),
      fixturePath("flutter", "privacy_test.dart"),
      dartProduction,
    );
    assert.equal(result.debt.length, 1);
    assert.equal(result.companion.length, 0);
  });
  check("Dart subject named only in a comment or string is debt", () => {
    const result = analyzeDartSource(
      dartSubjectTest(
        "import 'package:brightpath/core/privacy.dart';",
        "// applyPrivacy(o)\n final n='applyPrivacy(o)'; expect(n, isNotEmpty);",
      ),
      fixturePath("flutter", "privacy_test.dart"),
      dartProduction,
    );
    assert.equal(result.debt.length, 1);
  });
  check("Dart call to an unrelated symbol does not count", () => {
    const result = analyzeDartSource(
      dartSubjectTest(
        "import 'package:brightpath/core/privacy.dart'; import 'package:brightpath/core/other.dart';",
        "expect(otherCheck(), isTrue); final o=Options(); expect(o, isNotNull);",
      ),
      fixturePath("flutter", "privacy_test.dart"),
      dartProduction,
    );
    assert.equal(result.debt.length, 1);
    assert.equal(result.companion.length, 0);
  });
  check("Dart call to the subject without importing it does not count", () => {
    const result = analyzeDartSource(
      dartSubjectTest(
        "import 'package:brightpath/core/other.dart';",
        "applyPrivacy(o);",
      ),
      fixturePath("flutter", "privacy_test.dart"),
      dartProduction,
    );
    assert.equal(result.debt.length, 1);
  });
  const dartSubjectImport = "import 'package:brightpath/core/privacy.dart';";
  const dartLayoutTest = (imports, before, inMain, after = "") =>
    `import 'dart:io'; ${imports} import 'package:flutter_test/flutter_test.dart';
     ${before}
     void main(){ test('x',(){ final s=File('lib/core/privacy.dart').readAsStringSync(); expect(s, contains('o.on = false')); });
     ${inMain} }
     ${after}`;
  const dartCall = "final o=Options(); applyPrivacy(o); expect(o.on, isFalse);";
  const dartSlips = [
    ["a prefixed same-name call from another library",
      `${dartSubjectImport} import 'package:brightpath/core/other.dart' as other;`, "",
      "test('b',(){ final o=Options(); other.applyPrivacy(o); expect(o.on, isFalse); });"],
    ["a same-name member call", dartSubjectImport, "",
      "test('b',(){ final f=Fake(); f.applyPrivacy(1); expect(f.n, 1); });"],
    ["a test-local helper shadowing the subject", dartSubjectImport,
      "void applyPrivacy(Object o) {}", `test('b',(){ ${dartCall} });`],
    ["a call after return", dartSubjectImport, "",
      `test('b',(){ return; ${dartCall} });`],
    ["a call under if (false)", dartSubjectImport, "",
      "test('b',(){ final o=Options(); if (false) { applyPrivacy(o); } expect(o, isNotNull); });"],
    ["a call in an unused helper", dartSubjectImport, "", "",
      "void unused(Options o) { applyPrivacy(o); expect(o.on, isFalse); }"],
    ["a call in a skipped test", dartSubjectImport, "",
      `test('b',(){ ${dartCall} }, skip: true);`],
    ["a call in a skipped group", dartSubjectImport, "",
      `group('g',(){ test('b',(){ ${dartCall} }); }, skip: 'later');`],
    ["a call in a test with no assertion", dartSubjectImport, "",
      "test('b',(){ applyPrivacy(Options()); });"],
    ["a call in a block comment", dartSubjectImport, "",
      `/* test('b',(){ ${dartCall} }); */`],
    ["a call hidden by the import", "import 'package:brightpath/core/privacy.dart' hide applyPrivacy;", "",
      `test('b',(){ ${dartCall} });`],
  ];
  for (const [label, imports, before, inMain, after] of dartSlips) {
    check(`Dart exact-subject rule ignores ${label}`, () => {
      const result = analyzeDartSource(
        dartLayoutTest(imports, before, inMain, after),
        fixturePath("flutter", "privacy_test.dart"),
        dartProduction,
      );
      assert.equal(result.debt.length, 1);
      assert.equal(result.companion.length, 0);
    });
  }
  check("Dart exact-subject call in a separate running test counts", () => {
    const result = analyzeDartSource(
      dartLayoutTest(dartSubjectImport, "", `test('b',(){ ${dartCall} }, skip: false);`),
      fixturePath("flutter", "privacy_test.dart"),
      dartProduction,
    );
    assert.equal(result.debt.length, 0);
    assert.equal(result.companion.length, 1);
  });
  check("Dart production main() is never an exact-subject call", () => {
    const result = analyzeDartSource(
      `import 'dart:io'; import 'package:brightpath/main.dart'; import 'package:flutter_test/flutter_test.dart';
       void main(){ test('x',(){ final s=File('lib/main.dart').readAsStringSync(); expect(s, contains('runApp')); }); }`,
      fixturePath("flutter", "main_test.dart"),
      (path) =>
        path === normalizedDartReadPath("lib/main.dart")
          ? "void main() {\n  runApp(App());\n}\n"
          : null,
    );
    assert.equal(result.debt.length, 1);
    assert.equal(result.companion.length, 0);
  });
  check("raw source imports are detected", () => {
    const result = analyzeTypeScriptSource(
      `import source from '../handler.ts?raw'; it('x',()=>expect(source).toContain('if (ready)'));`,
      fixturePath("portal", "raw.test.ts"),
      "portal",
    );
    assert.equal(result.debt.length, 1);
  });
  check("a read without an assertion is not claimed as proof", () => {
    const result = analyzeTypeScriptSource(
      `import { readFileSync } from 'node:fs'; readFileSync(new URL('./handler.ts', import.meta.url),'utf8');`,
      fixturePath("backend", "handler.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 0);
  });
  check("dynamic compiler source inspection is debt", () => {
    const result = analyzeTypeScriptSource(
      `import ts from 'typescript'; const p=ts.createProgram(sourceFilesUnder(SRC_ROOT),{}); it('x',()=>expect(p.getSourceFiles().length).toBeGreaterThan(0));`,
      fixturePath("backend", "topology.spec.ts"),
      "backend",
    );
    assert.equal(result.debt.length, 1);
  });
  check("per-surface debt cannot be subsidized", () => {
    const current = Object.fromEntries(
      SURFACE_NAMES.map((name) => [
        name,
        {
          testFileCount: 10,
          debt: name === "backend" ? { "backend/src/new.spec.ts": 1 } : {},
        },
      ]),
    );
    const baseline = {
      schema_version: 1,
      surfaces: Object.fromEntries(
        SURFACE_NAMES.map((name) => [
          name,
          {
            minimum_test_files: 5,
            debt_files:
              name === "portal" ? { "apps/portal/src/old.test.ts": 1 } : {},
          },
        ]),
      ),
    };
    const comparison = compareToBaseline(current, baseline);
    assert.equal(comparison.regressions.length, 1);
    assert.equal(comparison.resolved.length, 1);
  });
  check("every corpus floor fails independently", () => {
    const current = Object.fromEntries(
      SURFACE_NAMES.map((name) => [
        name,
        {
          testFileCount: name === "marketing" ? 1 : 10,
          debt: {},
        },
      ]),
    );
    const baseline = {
      schema_version: 1,
      surfaces: Object.fromEntries(
        SURFACE_NAMES.map((name) => [
          name,
          {
            minimum_test_files: 2,
            debt_files: {},
          },
        ]),
      ),
    };
    const comparison = compareToBaseline(current, baseline);
    assert.deepEqual(
      comparison.floors.map((item) => item.surface),
      ["marketing"],
    );
  });

  console.log(`PASS: ${cases} cross-surface source-proof selftest cases`);
}

function main() {
  if (process.argv.includes("--selftest")) {
    runSelftest();
    return;
  }
  const current = analyzeRepository();
  const markerFailures = SURFACE_NAMES.flatMap(
    (name) => current[name].markerErrors,
  );
  if (markerFailures.length > 0) {
    console.error("FAIL: invalid INV-VERIFY-024 exemption markers:");
    markerFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }

  let baseline = null;
  try {
    baseline = validateBaseline(
      JSON.parse(readFileSync(BASELINE_FILE, "utf8")),
    );
  } catch {
    baseline = null;
  }

  if (process.argv.includes("--update")) {
    let transition;
    try {
      transition = updateShrinkOnlyRatchet({
        baselinePath: BASELINE_FILE,
        current,
        parseBaseline: (text) => {
          const value = validateBaseline(JSON.parse(text));
          if (value === null) throw new Error("unsupported source-proof baseline");
          return value;
        },
        compare: (next, prior) => {
          const comparison = compareToBaseline(next, prior);
          const raisedFloors = SURFACE_NAMES.filter(
            (name) => next[name].testFileCount > prior.surfaces[name].minimum_test_files,
          );
          return {
            regressions: [
              ...comparison.regressions.map(
                (item) => `${item.surface}:${item.path} grew ${item.baseline} -> ${item.current}`,
              ),
              ...comparison.floors.map(
                (item) => `${item.surface} corpus fell ${item.floor} -> ${item.current}`,
              ),
            ],
            improvements: [
              ...comparison.resolved.map(
                (item) => `${item.surface}:${item.path} shrank ${item.baseline} -> ${item.current}`,
              ),
              ...raisedFloors.map((name) => `${name} corpus floor raised`),
            ],
          };
        },
        serialize: (next, prior) =>
          `${JSON.stringify(updatedBaseline(next, prior), null, 2)}\n`,
        label: "cross-surface source-proof baseline",
      });
    } catch (error) {
      console.error(`FAIL: ${error.message}`);
      process.exit(1);
    }
    console.log(`baseline ${transition.changed ? "tightened" : "unchanged"} -> ${BASELINE_FILE}`);
    return;
  }

  if (baseline === null) {
    console.error(`FAIL: ${BASELINE_FILE} is missing or malformed.`);
    process.exit(1);
  }
  const comparison = compareToBaseline(current, baseline);
  for (const name of SURFACE_NAMES) {
    const surface = current[name];
    const debtSites = Object.values(surface.debt).reduce(
      (sum, count) => sum + count,
      0,
    );
    console.log(
      `${name}: ${surface.testFileCount} tests (floor ${baseline.surfaces[name].minimum_test_files}); ` +
        `${Object.keys(surface.debt).length} debt files / ${debtSites} sites; ` +
        `${surface.companions.length} behavioural companions; ${surface.exemptions.length} explicit exemptions`,
    );
    for (const item of surface.details) {
      console.log(
        `  DEBT ${item.path}:${item.line} -> ${item.targetPath ? displayPath(item.targetPath) : "dynamic production corpus"}`,
      );
    }
  }
  if (comparison.floors.length > 0) {
    console.error(
      "FAIL: a test corpus fell below its independent floor (INV-VERIFY-002):",
    );
    comparison.floors.forEach((item) =>
      console.error(`  ${item.surface}: ${item.current} < ${item.floor}`),
    );
  }
  if (comparison.regressions.length > 0) {
    console.error(
      "FAIL: cross-surface source-only proof debt increased (INV-VERIFY-024):",
    );
    comparison.regressions.forEach((item) =>
      console.error(
        `  ${item.surface} ${item.path}: ${item.current} > ${item.baseline}`,
      ),
    );
  }
  if (comparison.floors.length > 0 || comparison.regressions.length > 0) {
    process.exit(1);
  }
  for (const item of comparison.resolved) {
    console.log(
      `  RESOLVED ${item.surface} ${item.path}: ${item.baseline - item.current}; ` +
        "tighten with --update",
    );
  }
  console.log("PASS");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
