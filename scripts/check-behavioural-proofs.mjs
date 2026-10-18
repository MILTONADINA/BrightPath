#!/usr/bin/env node
/**
 * INV-VERIFY-024 — source text is not a behavioural regression proof.
 *
 * A test that reads `index.ts` and finds a guard's spelling stays green when
 * the guard is neutered (`if (guard)` -> `if (false && guard)`). That exact
 * mutation survived all thirteen Airtel tests: the line still existed, while
 * the provider dispatch it was meant to stop remained reachable.
 *
 * This gate audits source-reading edge tests at the HANDLER level. Text is a
 * useful additional topology proof, so a handler is compliant when some test
 * imports and invokes its exported, dependency-seamed production entrypoint.
 * Every text-only handler bucket is independently ratcheted: exported and
 * injectable, exported but hard-wired, and unexported `serve(async (...) =>
 * ...)` closures. They are not disguised as behaviour merely because an export
 * exists elsewhere in the module, and resolving one bucket cannot subsidize
 * growth in another. Disk-enumeration tests remain legitimate class checks and
 * are explicitly classified rather than suppressed by filename.
 *
 * Usage:
 *   node scripts/check-behavioural-proofs.mjs
 *   node scripts/check-behavioural-proofs.mjs --selftest
 *   node scripts/check-behavioural-proofs.mjs --update
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import {
  basename,
  dirname,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
} from "node:path";
import ts from "typescript";
import {
  compareCounterDebt,
  updateShrinkOnlyRatchet,
} from "./shrink-only-ratchet.mjs";

const FUNCTIONS_ROOT = normalize(resolve("supabase/functions"));
const BASELINE_FILE = "scripts/.behavioural-proofs-baseline";

// INV-VERIFY-002: a renamed tree or narrowed suffix must not look clean. These
// floors sit below the first measurement of 227 tests and 68 entrypoints.
const MIN_FILES = 200;
const MIN_HANDLER_FILES = 60;

const ASSERTION_NAMES = new Set([
  "assert",
  "assertEquals",
  "assertFalse",
  "assertMatch",
  "assertNotEquals",
  "assertRejects",
  "assertStringIncludes",
  "expect",
]);
const DIRECTORY_ENUMERATION_NAMES = new Set([
  "readDir",
  "readDirSync",
  "readdirSync",
]);
const TEXT_OPERATION_NAMES = new Set([
  "endsWith",
  "includes",
  "indexOf",
  "match",
  "matchAll",
  "search",
  "startsWith",
  "test",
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
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      walkFiles(path, out);
    } else if (entry.isFile()) {
      out.push(normalize(path));
    }
  }
  return out;
}

function hasExportModifier(node) {
  return !!node.modifiers?.some(
    (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
  );
}

function callName(expression) {
  if (ts.isIdentifier(expression)) return expression.text;
  if (ts.isPropertyAccessExpression(expression)) return expression.name.text;
  return "";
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

function variableInitializers(ast) {
  const initializers = new Map();
  function visit(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) {
      initializers.set(node.name.text, node.initializer);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return initializers;
}

function isImportMetaUrl(node, ast) {
  return node?.getText(ast) === "import.meta.url";
}

function staticText(expression, context, seen = new Set()) {
  const node = unwrap(expression);
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isIdentifier(node)) {
    if (seen.has(node.text)) return null;
    const initializer = context.initializers.get(node.text);
    if (!initializer) return null;
    return staticText(initializer, context, new Set([...seen, node.text]));
  }
  if (ts.isTemplateExpression(node)) {
    let value = node.head.text;
    for (const span of node.templateSpans) {
      const part = staticText(span.expression, context, seen);
      if (part === null) return null;
      value += part + span.literal.text;
    }
    return value;
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = staticText(node.left, context, seen);
    const right = staticText(node.right, context, seen);
    return left === null || right === null ? null : left + right;
  }
  if (ts.isPropertyAccessExpression(node) && node.name.text === "pathname") {
    const location = resolveLocation(node.expression, context, seen);
    if (!location) return null;
    // URL.pathname preserves the trailing slash for a directory URL. Dropping
    // it turned `${dir}index.ts` into `function-nameindex.ts`, after which the
    // old classifier silently discarded the source reader (INV-VERIFY-024).
    return location.directory ? `${location.path}/` : location.path;
  }
  return null;
}

function resolveLocation(expression, context, seen = new Set()) {
  const node = unwrap(expression);
  if (!node) return null;
  if (isImportMetaUrl(node, context.ast)) {
    return { path: context.testPath, directory: false };
  }
  if (ts.isIdentifier(node)) {
    if (seen.has(node.text)) return null;
    const initializer = context.initializers.get(node.text);
    if (!initializer) return null;
    return resolveLocation(initializer, context, new Set([...seen, node.text]));
  }
  if (
    ts.isNewExpression(node) &&
    callName(node.expression) === "URL" &&
    node.arguments?.length
  ) {
    const fragment = staticText(node.arguments[0], context, seen);
    if (fragment === null) return null;
    let basePath = context.testPath;
    let baseDirectory = false;
    if (node.arguments[1]) {
      const base = resolveLocation(node.arguments[1], context, seen);
      if (!base) return null;
      basePath = base.path;
      baseDirectory = base.directory;
    }
    const path = isAbsolute(fragment)
      ? normalize(fragment)
      : normalize(
          resolve(baseDirectory ? basePath : dirname(basePath), fragment),
        );
    return {
      path,
      directory: /\/$/.test(fragment) || /(?:^|\/)\.{1,2}$/.test(fragment),
    };
  }
  if (ts.isPropertyAccessExpression(node) && node.name.text === "pathname") {
    return resolveLocation(node.expression, context, seen);
  }
  const text = staticText(node, context, seen);
  if (text === null) return null;
  return {
    path: isAbsolute(text)
      ? normalize(text)
      : normalize(resolve(dirname(context.testPath), text)),
    directory: /\/$/.test(text),
  };
}

function isTextReadCall(node) {
  if (!ts.isCallExpression(node)) return false;
  const name = callName(node.expression);
  return (
    name === "readTextFile" ||
    name === "readTextFileSync" ||
    name === "readFileSync"
  );
}

function assertionBindings(ast) {
  const names = new Set(ASSERTION_NAMES);
  const namespaces = new Set();
  for (const statement of ast.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !/(?:\/assert(?:\/mod)?\.ts(?:$|[?#])|@std\/assert|node:assert)/.test(
        statement.moduleSpecifier.text,
      )
    ) {
      continue;
    }
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) {
      namespaces.add(bindings.name.text);
    } else if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) names.add(element.name.text);
    }
    if (statement.importClause?.name)
      names.add(statement.importClause.name.text);
  }
  return { names, namespaces };
}

function isAssertionCall(node, bindings) {
  if (!ts.isCallExpression(node)) return false;
  const expression = unwrap(node.expression);
  if (ts.isIdentifier(expression)) {
    return (
      bindings.names.has(expression.text) ||
      /^assert(?:[A-Z_]|$)/.test(expression.text)
    );
  }
  return (
    ts.isPropertyAccessExpression(expression) &&
    ts.isIdentifier(expression.expression) &&
    bindings.namespaces.has(expression.expression.text)
  );
}

function isTextOperation(node) {
  return (
    ts.isCallExpression(node) &&
    TEXT_OPERATION_NAMES.has(callName(node.expression))
  );
}

function functionIndexFor(path, functionsRoot, hasFile) {
  if (basename(path) === "index.ts" && hasFile(path)) return path;
  const rel = relative(functionsRoot, path);
  if (rel.startsWith("..") || isAbsolute(rel)) return null;
  const [directory] = rel.split(/[\\/]/);
  if (!directory || directory === "_shared") return null;
  const indexPath = normalize(join(functionsRoot, directory, "index.ts"));
  return hasFile(indexPath) ? indexPath : null;
}

function containsNode(root, predicate) {
  let found = false;
  function visit(node) {
    if (found) return;
    if (predicate(node)) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  return found;
}

function isSourceNamedTextOperation(node) {
  if (
    !isTextOperation(node) ||
    !ts.isPropertyAccessExpression(node.expression)
  ) {
    return false;
  }
  const receiver = unwrap(node.expression.expression);
  return (
    ts.isIdentifier(receiver) &&
    /^(?:src|source|[A-Za-z0-9_]*source|implementation(?:text)?)$/i.test(
      receiver.text,
    )
  );
}

/** Resolve direct reads and retain unresolved read expressions fail-closed. */
export function sourceReadsIn(testPath, source, options = {}) {
  const ast = sourceFile(testPath, source);
  const initializers = variableInitializers(ast);
  const context = { ast, initializers, testPath };
  const assertionsContext = assertionBindings(ast);
  const hasFile = options.hasFile ?? existsSync;
  const functionsRoot = options.functionsRoot ?? FUNCTIONS_ROOT;
  const operations = [];
  let assertions = 0;
  let textOperations = 0;
  const sourceNamedOperations = [];

  function bindingNames(name, out = new Set()) {
    if (ts.isIdentifier(name)) out.add(name.text);
    else if (ts.isVariableDeclarationList(name)) {
      for (const declaration of name.declarations)
        bindingNames(declaration.name, out);
    } else if (ts.isVariableDeclaration(name)) bindingNames(name.name, out);
    else if (
      ts.isArrayBindingPattern(name) ||
      ts.isObjectBindingPattern(name)
    ) {
      for (const element of name.elements) {
        if (ts.isBindingElement(element)) bindingNames(element.name, out);
      }
    }
    return out;
  }

  function expressionDependsOn(expression, required, seen = new Set()) {
    const references = referencedIdentifiers(expression);
    if ([...references].some((name) => required.has(name))) return true;
    for (const name of references) {
      if (seen.has(name)) continue;
      const initializer = initializers.get(name);
      if (
        initializer &&
        expressionDependsOn(initializer, required, new Set([...seen, name]))
      ) {
        return true;
      }
    }
    return false;
  }

  function isRootEnumeration(expression, seen = new Set()) {
    const node = unwrap(expression);
    if (!node) return false;
    if (ts.isIdentifier(node)) {
      if (seen.has(node.text)) return false;
      const initializer = initializers.get(node.text);
      return initializer
        ? isRootEnumeration(initializer, new Set([...seen, node.text]))
        : false;
    }
    if (
      !ts.isCallExpression(node) ||
      !DIRECTORY_ENUMERATION_NAMES.has(callName(node.expression)) ||
      !node.arguments[0]
    ) {
      return false;
    }
    const location = resolveLocation(node.arguments[0], context);
    return !!location && normalize(location.path) === normalize(functionsRoot);
  }

  const functionNodes = new Map();
  for (const statement of ast.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      functionNodes.set(statement.name.text, statement);
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const value = unwrap(declaration.initializer);
        if (
          ts.isIdentifier(declaration.name) &&
          value &&
          (ts.isArrowFunction(value) || ts.isFunctionExpression(value))
        ) {
          functionNodes.set(declaration.name.text, value);
        }
      }
    }
  }

  // A topology-producing helper must actually read source under a loop driven
  // by the root enumeration. Merely mentioning Deno.readDir elsewhere cannot
  // launder an unrelated fixed-handler text assertion (INV-VERIFY-024).
  const topologyProducers = new Set();
  for (const [name, fn] of functionNodes) {
    if (
      containsNode(
        fn,
        (node) =>
          ts.isForOfStatement(node) &&
          isRootEnumeration(node.expression) &&
          containsNode(
            node.statement,
            (child) =>
              isTextReadCall(child) &&
              child.arguments[0] &&
              expressionDependsOn(
                child.arguments[0],
                bindingNames(node.initializer),
              ),
          ),
      )
    ) {
      topologyProducers.add(name);
    }
  }

  function expressionUsesTopologyProducer(expression) {
    return containsNode(expression, (node) => {
      if (!ts.isCallExpression(node)) return false;
      const callee = unwrap(node.expression);
      return ts.isIdentifier(callee) && topologyProducers.has(callee.text);
    });
  }

  const topologyIterables = new Set();
  for (const [name, initializer] of initializers) {
    if (expressionUsesTopologyProducer(initializer))
      topologyIterables.add(name);
  }

  function isTopologyLoop(expression) {
    const node = unwrap(expression);
    return (
      isRootEnumeration(node) ||
      (ts.isIdentifier(node) && topologyIterables.has(node.text)) ||
      expressionUsesTopologyProducer(node)
    );
  }

  function visit(node, topologyBindings = new Set()) {
    if (isAssertionCall(node, assertionsContext)) assertions += 1;
    if (isTextOperation(node)) textOperations += 1;
    if (isSourceNamedTextOperation(node)) {
      sourceNamedOperations.push({
        node,
        topologyBindings: new Set(topologyBindings),
      });
    }
    if (isTextReadCall(node)) {
      const location = node.arguments[0]
        ? resolveLocation(node.arguments[0], context)
        : null;
      operations.push({
        target: location?.path ?? null,
        text: node.getText(ast),
        node,
        argument: node.arguments[0] ?? null,
        // A class check must read the sibling selected by the enumeration.
        // A fixed `pay/index.ts` read repeated inside a directory loop is still
        // a fixed-instance source assertion (INV-VERIFY-013 / INV-VERIFY-024).
        topology:
          topologyBindings.size > 0 &&
          !!node.arguments[0] &&
          expressionDependsOn(node.arguments[0], topologyBindings),
      });
    }
    if (ts.isForOfStatement(node)) {
      visit(node.initializer, topologyBindings);
      visit(node.expression, topologyBindings);
      const nestedBindings = new Set(topologyBindings);
      if (isTopologyLoop(node.expression)) {
        for (const name of bindingNames(node.initializer))
          nestedBindings.add(name);
      }
      visit(node.statement, nestedBindings);
      return;
    }
    ts.forEachChild(node, (child) => visit(child, topologyBindings));
  }
  visit(ast);

  // `source.includes(...)` is itself one of the prohibited proof shapes. If
  // its read was moved behind an imported helper, fail closed against the
  // sibling handler rather than letting the missing raw read spelling evade
  // the gate. Direct reads remain authoritative when present.
  for (const operation of sourceNamedOperations) {
    const receiver = unwrap(operation.node.expression.expression);
    const initializer = ts.isIdentifier(receiver)
      ? initializers.get(receiver.text)
      : null;
    const receiverIsTopologyValue =
      ts.isIdentifier(receiver) &&
      (() => {
        for (
          let parent = operation.node.parent;
          parent;
          parent = parent.parent
        ) {
          if (
            ts.isForOfStatement(parent) &&
            bindingNames(parent.initializer).has(receiver.text) &&
            isTopologyLoop(parent.expression)
          ) {
            return true;
          }
        }
        return false;
      })();
    const originDependsOnTopology =
      operation.topologyBindings.size > 0 &&
      ((initializer &&
        expressionDependsOn(initializer, operation.topologyBindings)) ||
        receiverIsTopologyValue);
    if (originDependsOnTopology) continue;

    function expressionHasLocalRead(expression, seen = new Set()) {
      if (
        containsNode(expression, isTextReadCall) ||
        containsNode(expression, (node) => {
          if (!ts.isCallExpression(node)) return false;
          const callee = unwrap(node.expression);
          const fn = ts.isIdentifier(callee)
            ? functionNodes.get(callee.text)
            : null;
          return !!fn && containsNode(fn, isTextReadCall);
        })
      ) {
        return true;
      }
      for (const name of referencedIdentifiers(expression)) {
        if (seen.has(name)) continue;
        const value = initializers.get(name);
        if (value && expressionHasLocalRead(value, new Set([...seen, name]))) {
          return true;
        }
      }
      return false;
    }
    const hasLocalReadOrigin =
      (initializer && expressionHasLocalRead(initializer)) ||
      (ts.isIdentifier(receiver) &&
        (() => {
          for (
            let parent = operation.node.parent;
            parent;
            parent = parent.parent
          ) {
            if (
              ts.isForOfStatement(parent) &&
              bindingNames(parent.initializer).has(receiver.text) &&
              expressionHasLocalRead(parent.expression)
            ) {
              return true;
            }
          }
          return false;
        })());
    if (hasLocalReadOrigin) continue;

    let sibling = normalize(join(dirname(testPath), "index.ts"));
    const value = unwrap(initializer);
    if (value && ts.isCallExpression(value)) {
      for (const argument of value.arguments) {
        const name = staticText(argument, context);
        if (name && /^[a-z0-9][a-z0-9-]+$/.test(name)) {
          const namedHandler = normalize(join(functionsRoot, name, "index.ts"));
          if (hasFile(namedHandler)) sibling = namedHandler;
        }
      }
    }
    operations.push({
      target: hasFile(sibling) ? sibling : null,
      text: operation.node.getText(ast),
      node: operation.node,
      argument: null,
      topology: false,
    });
  }

  const isSourceAssertion =
    operations.length > 0 && assertions > 0 && textOperations > 0;
  if (!isSourceAssertion) {
    return {
      isSourceAssertion: false,
      targets: [],
      unresolved: [],
      enumeratesFunctionTree: false,
    };
  }

  const targets = new Set();
  const unresolvedOperations = [];
  for (const operation of operations) {
    if (operation.topology) continue;
    if (operation.target && hasFile(operation.target)) {
      targets.add(normalize(operation.target));
    } else {
      unresolvedOperations.push(operation);
    }
  }

  const enumeratesFunctionTree = operations.some(
    (operation) => operation.topology,
  );

  function variantsFor(expression, bindings, seen = new Set()) {
    const node = unwrap(expression);
    if (!node) return [];
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      return [node.text];
    }
    if (ts.isIdentifier(node)) {
      if (bindings.has(node.text)) return [...bindings.get(node.text)];
      if (seen.has(node.text)) return [];
      const initializer = initializers.get(node.text);
      return initializer
        ? variantsFor(initializer, bindings, new Set([...seen, node.text]))
        : [];
    }
    if (ts.isTemplateExpression(node)) {
      let values = [node.head.text];
      for (const span of node.templateSpans) {
        const parts = variantsFor(span.expression, bindings, seen);
        if (parts.length === 0) return [];
        values = values.flatMap((left) =>
          parts.map((part) => left + part + span.literal.text),
        );
      }
      return values.slice(0, 500);
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.PlusToken
    ) {
      const left = variantsFor(node.left, bindings, seen);
      const right = variantsFor(node.right, bindings, seen);
      return left.flatMap((a) => right.map((b) => a + b)).slice(0, 500);
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "pathname") {
      const locations = locationVariants(node.expression, bindings, seen);
      return locations.map((location) =>
        location.directory ? `${location.path}/` : location.path,
      );
    }
    return [];
  }

  function locationVariants(expression, bindings, seen = new Set()) {
    const node = unwrap(expression);
    if (!node) return [];
    if (isImportMetaUrl(node, ast)) {
      return [{ path: testPath, directory: false }];
    }
    if (ts.isIdentifier(node) && !bindings.has(node.text)) {
      if (seen.has(node.text)) return [];
      const initializer = initializers.get(node.text);
      if (initializer) {
        return locationVariants(
          initializer,
          bindings,
          new Set([...seen, node.text]),
        );
      }
    }
    if (
      ts.isNewExpression(node) &&
      callName(node.expression) === "URL" &&
      node.arguments?.length
    ) {
      const fragments = variantsFor(node.arguments[0], bindings, seen);
      const bases = node.arguments[1]
        ? locationVariants(node.arguments[1], bindings, seen)
        : [{ path: testPath, directory: false }];
      return bases.flatMap((base) =>
        fragments.map((fragment) => ({
          path: isAbsolute(fragment)
            ? normalize(fragment)
            : normalize(
                resolve(
                  base.directory ? base.path : dirname(base.path),
                  fragment,
                ),
              ),
          directory: /\/$/.test(fragment) || /(?:^|\/)\.{1,2}$/.test(fragment),
        })),
      );
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === "pathname") {
      return locationVariants(node.expression, bindings, seen);
    }
    return variantsFor(node, bindings, seen).map((value) => ({
      path: isAbsolute(value)
        ? normalize(value)
        : normalize(resolve(dirname(testPath), value)),
      directory: /\/$/.test(value),
    }));
  }

  function iterableElements(expression, bindings) {
    let node = unwrap(expression);
    if (ts.isIdentifier(node)) node = unwrap(initializers.get(node.text));
    if (
      node &&
      ts.isNewExpression(node) &&
      callName(node.expression) === "Map" &&
      node.arguments?.[0]
    ) {
      node = unwrap(node.arguments[0]);
    }
    return node && ts.isArrayLiteralExpression(node) ? [...node.elements] : [];
  }

  function bindPattern(pattern, elements, bindings) {
    if (ts.isIdentifier(pattern)) {
      const values = elements.flatMap((element) =>
        variantsFor(element, bindings),
      );
      if (values.length > 0) bindings.set(pattern.text, new Set(values));
      return;
    }
    if (ts.isArrayBindingPattern(pattern)) {
      pattern.elements.forEach((binding, index) => {
        if (!ts.isBindingElement(binding)) return;
        const values = elements.flatMap((element) => {
          const tuple = unwrap(element);
          return ts.isArrayLiteralExpression(tuple) && tuple.elements[index]
            ? variantsFor(tuple.elements[index], bindings)
            : [];
        });
        if (ts.isIdentifier(binding.name) && values.length > 0) {
          bindings.set(binding.name.text, new Set(values));
        }
      });
      return;
    }
    if (ts.isObjectBindingPattern(pattern)) {
      for (const binding of pattern.elements) {
        if (!ts.isIdentifier(binding.name)) continue;
        const propertyName =
          binding.propertyName?.getText(ast) ?? binding.name.text;
        const values = elements.flatMap((element) => {
          const object = unwrap(element);
          if (!ts.isObjectLiteralExpression(object)) return [];
          for (const property of object.properties) {
            if (
              ts.isPropertyAssignment(property) &&
              property.name.getText(ast).replace(/["']/g, "") === propertyName
            ) {
              return variantsFor(property.initializer, bindings);
            }
            if (
              ts.isShorthandPropertyAssignment(property) &&
              property.name.text === propertyName
            ) {
              return variantsFor(property.name, bindings);
            }
          }
          return [];
        });
        if (values.length > 0) {
          bindings.set(binding.name.text, new Set(values));
        }
      }
    }
  }

  function lexicalBindings(node) {
    const loops = [];
    for (let parent = node?.parent; parent; parent = parent.parent) {
      if (ts.isForOfStatement(parent)) loops.push(parent);
    }
    const bindings = new Map();
    for (const loop of loops.reverse()) {
      const declaration = loop.initializer.declarations?.[0];
      if (!declaration) continue;
      bindPattern(
        declaration.name,
        iterableElements(loop.expression, bindings),
        bindings,
      );
    }
    return bindings;
  }

  function enclosingNamedFunction(node) {
    for (let parent = node?.parent; parent; parent = parent.parent) {
      if (ts.isFunctionDeclaration(parent) && parent.name) {
        return { name: parent.name.text, node: parent };
      }
      if (
        (ts.isArrowFunction(parent) || ts.isFunctionExpression(parent)) &&
        ts.isVariableDeclaration(parent.parent) &&
        ts.isIdentifier(parent.parent.name)
      ) {
        return { name: parent.parent.name.text, node: parent };
      }
    }
    return null;
  }

  function bindingsForOperation(operation) {
    const bindings = lexicalBindings(operation.node);
    for (let parent = operation.node?.parent; parent; parent = parent.parent) {
      if (
        (ts.isArrowFunction(parent) || ts.isFunctionExpression(parent)) &&
        parent.parameters[0] &&
        ts.isCallExpression(parent.parent) &&
        ts.isPropertyAccessExpression(parent.parent.expression) &&
        parent.parent.expression.name.text === "map"
      ) {
        bindPattern(
          parent.parameters[0].name,
          iterableElements(parent.parent.expression.expression, bindings),
          bindings,
        );
      }
    }
    const owner = enclosingNamedFunction(operation.node);
    if (!owner) return bindings;
    const parameterNames = owner.node.parameters.map((parameter) =>
      ts.isIdentifier(parameter.name) ? parameter.name.text : null,
    );
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const callee = unwrap(node.expression);
        if (ts.isIdentifier(callee) && callee.text === owner.name) {
          const callBindings = lexicalBindings(node);
          parameterNames.forEach((name, index) => {
            if (!name || !node.arguments[index]) return;
            const values = variantsFor(node.arguments[index], callBindings);
            if (values.length === 0) return;
            const current = bindings.get(name) ?? new Set();
            values.forEach((value) => current.add(value));
            bindings.set(name, current);
          });
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
    return bindings;
  }

  const unresolved = [];
  for (const operation of unresolvedOperations) {
    if (!operation.argument) {
      unresolved.push(operation.text);
      continue;
    }
    const locations = locationVariants(
      operation.argument,
      bindingsForOperation(operation),
    );
    const existing = locations.filter((location) => hasFile(location.path));
    if (existing.length === 0) {
      const argument = unwrap(operation.argument);
      const dynamicBase =
        argument &&
        ts.isNewExpression(argument) &&
        callName(argument.expression) === "URL" &&
        argument.arguments?.[1]
          ? resolveLocation(argument.arguments[1], context)
          : null;
      const baseRelative = dynamicBase
        ? relative(functionsRoot, dynamicBase.path)
        : "";
      if (
        dynamicBase &&
        (baseRelative.startsWith("..") || isAbsolute(baseRelative)) &&
        existsSync(dynamicBase.path)
      ) {
        // Dynamic reads of migrations/docs outside the edge tree are retained
        // in the non-handler information bucket. They are not allowed to stand
        // in for a handler proof, but nor are they an unresolved handler path.
        targets.add(normalize(dynamicBase.path));
        continue;
      }
      unresolved.push(operation.text);
      continue;
    }
    existing.forEach((location) => targets.add(normalize(location.path)));
  }

  return {
    isSourceAssertion: true,
    targets: [...targets].sort(),
    unresolved,
    enumeratesFunctionTree,
  };
}

function declarationParameters(node) {
  if (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node)
  ) {
    return node.parameters ?? [];
  }
  return [];
}

/** Find the symbol actually wired to serve(), not arbitrary exported helpers. */
export function classifyImplementation(path, source) {
  const ast = sourceFile(path, source);
  const declarations = new Map();
  let hasServe = false;
  let inlineServe = false;
  let hasUnguardedServe = false;
  const servedNames = new Set();

  for (const statement of ast.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      declarations.set(statement.name.text, {
        exported: hasExportModifier(statement),
        node: statement,
        initializer: null,
        parameters: declarationParameters(statement),
      });
    }
    if (ts.isVariableStatement(statement)) {
      const exported = hasExportModifier(statement);
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name)) continue;
        declarations.set(declaration.name.text, {
          exported,
          node: declaration,
          initializer: declaration.initializer ?? null,
          parameters: declaration.initializer
            ? declarationParameters(unwrap(declaration.initializer))
            : [],
        });
      }
    }
  }

  function forwardedHandlerName(fn) {
    let expression = null;
    if (!ts.isBlock(fn.body)) {
      expression = unwrap(fn.body);
    } else if (
      fn.body.statements.length === 1 &&
      ts.isReturnStatement(fn.body.statements[0]) &&
      fn.body.statements[0].expression
    ) {
      expression = unwrap(fn.body.statements[0].expression);
    }
    return expression &&
      ts.isCallExpression(expression) &&
      ts.isIdentifier(unwrap(expression.expression)) &&
      declarations.has(unwrap(expression.expression).text)
      ? unwrap(expression.expression).text
      : null;
  }

  function isPositivelyMainGuarded(node) {
    let child = node;
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (
        ts.isIfStatement(parent) &&
        child === parent.thenStatement &&
        unwrap(parent.expression)?.getText(ast) === "import.meta.main"
      ) {
        return true;
      }
      child = parent;
    }
    return false;
  }

  function visit(node) {
    if (ts.isCallExpression(node) && callName(node.expression) === "serve") {
      hasServe = true;
      if (!isPositivelyMainGuarded(node)) hasUnguardedServe = true;
      const subject = unwrap(node.arguments[0]);
      if (subject && ts.isIdentifier(subject)) {
        servedNames.add(subject.text);
      } else if (
        subject &&
        (ts.isArrowFunction(subject) || ts.isFunctionExpression(subject))
      ) {
        // Only a transparent `req => handler(req)` forwarder makes the exported
        // handler the deployed subject. Promoting every helper called by a live
        // closure let an exported auth helper masquerade as handler coverage
        // while the actual serve closure remained untested (INV-VERIFY-024).
        const forwarded = forwardedHandlerName(subject);
        if (forwarded) servedNames.add(forwarded);
        else inlineServe = true;
      } else if (
        subject &&
        ts.isCallExpression(subject) &&
        ts.isIdentifier(subject.expression)
      ) {
        servedNames.add(subject.expression.text);
      } else {
        inlineServe = true;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);

  const actual = [...servedNames]
    .map((name) => [name, declarations.get(name)])
    .filter(([, declaration]) => declaration);
  const exportedActual = actual.filter(
    ([, declaration]) => declaration.exported,
  );
  const behaviouralNames = new Set(exportedActual.map(([name]) => name));
  let injectable = false;

  for (const [name, declaration] of exportedActual) {
    // INV-VERIFY-024: a seam is structural, not a naming convention. A live
    // `(req, deps = {})` or `(req, options = {})` handler is just as injectable
    // as one spelling the second parameter `dependencyOverrides`.
    if (declaration.parameters.length > 1) injectable = true;

    const initializer = unwrap(declaration.initializer);
    if (
      initializer &&
      ts.isCallExpression(initializer) &&
      ts.isIdentifier(initializer.expression)
    ) {
      const factoryName = initializer.expression.text;
      const factory = declarations.get(factoryName);
      if (
        factory?.exported &&
        /^create.*Handler$/i.test(factoryName) &&
        factory.parameters.length > 0
      ) {
        injectable = true;
        behaviouralNames.add(factoryName);
      }
    }
    if (/^create.*Handler$/i.test(name) && declaration.parameters.length > 0) {
      injectable = true;
    }
  }

  // A factory may be the served expression itself rather than an initializer.
  for (const name of servedNames) {
    const declaration = declarations.get(name);
    if (
      declaration?.exported &&
      /^create.*Handler$/i.test(name) &&
      declaration.parameters.length > 0
    ) {
      injectable = true;
      behaviouralNames.add(name);
    }
  }

  // `import.meta.main` elsewhere, or its negation around serve(), does not make
  // importing the module safe. Every live serve call needs its own positive
  // ancestor guard (INV-VERIFY-024).
  const importSafe = !hasServe || !hasUnguardedServe;
  if (exportedActual.length > 0 && injectable && importSafe) {
    return {
      kind: "exported-injectable",
      names: [...behaviouralNames].sort(),
      reason:
        "live serve target is exported, import-safe, and dependency-seamed",
    };
  }
  if (exportedActual.length > 0) {
    const reasons = [];
    if (!injectable) reasons.push("hard-wired dependencies");
    if (!importSafe)
      reasons.push("top-level serve is not guarded by import.meta.main");
    return {
      kind: "exported-hardwired",
      names: [...behaviouralNames].sort(),
      reason:
        reasons.join("; ") || "exported live handler lacks an injectable seam",
    };
  }
  return {
    kind: "unexported",
    names: [],
    reason:
      inlineServe || hasServe
        ? "live serve target is an unexported closure/function"
        : "no exported live handler is wired to serve",
  };
}

function resolveImport(testPath, specifier, hasFile) {
  if (!specifier.startsWith(".")) return null;
  const raw = normalize(resolve(dirname(testPath), specifier));
  for (const candidate of [raw, `${raw}.ts`, join(raw, "index.ts")]) {
    if (hasFile(candidate)) return normalize(candidate);
  }
  return raw;
}

function functionReturnExpressions(node) {
  const body = node.body;
  if (!body) return [];
  if (!ts.isBlock(body)) return [body];
  const returned = [];
  function visit(child) {
    if (child !== body && ts.isFunctionLike(child)) return;
    if (ts.isReturnStatement(child) && child.expression) {
      returned.push(child.expression);
      return;
    }
    ts.forEachChild(child, visit);
  }
  visit(body);
  return returned;
}

function referencedIdentifiers(node) {
  const names = new Set();
  function visit(child) {
    // Property/member spellings are not value references. Counting the `response`
    // key in `unrelated.response` let an unrelated assertion inherit taint from
    // a local variable also named response (INV-VERIFY-024).
    if (ts.isPropertyAccessExpression(child)) {
      visit(child.expression);
      return;
    }
    if (ts.isElementAccessExpression(child)) {
      visit(child.expression);
      if (child.argumentExpression) visit(child.argumentExpression);
      return;
    }
    if (ts.isPropertyAssignment(child)) {
      if (ts.isComputedPropertyName(child.name)) visit(child.name.expression);
      visit(child.initializer);
      return;
    }
    if (ts.isIdentifier(child)) names.add(child.text);
    ts.forEachChild(child, visit);
  }
  visit(node);
  return names;
}

/**
 * INV-VERIFY-024: an import and a call are still not proof. The value produced
 * by the production handler must reach an assertion in the SAME Deno.test.
 * Thus `await handler(); assert(true)` and constructing a handler factory are
 * both debt, while status/body/rejection assertions are behavioural evidence.
 */
export function hasBehaviouralInvocation(
  testPath,
  source,
  implementationPath,
  handlerNames,
  hasFile = existsSync,
) {
  if (handlerNames.length === 0) return false;
  const ast = sourceFile(testPath, source);
  const candidates = new Set(handlerNames);
  const localNames = new Map();
  const namespaces = new Set();
  const assertionsContext = assertionBindings(ast);

  for (const statement of ast.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier)
    )
      continue;
    const target = resolveImport(
      testPath,
      statement.moduleSpecifier.text,
      hasFile,
    );
    if (target !== normalize(implementationPath)) continue;
    const clause = statement.importClause;
    if (!clause?.namedBindings) continue;
    if (ts.isNamespaceImport(clause.namedBindings)) {
      namespaces.add(clause.namedBindings.name.text);
      continue;
    }
    for (const element of clause.namedBindings.elements) {
      const imported = element.propertyName?.text ?? element.name.text;
      if (candidates.has(imported)) localNames.set(element.name.text, imported);
    }
  }

  function importedCandidate(call) {
    if (!ts.isCallExpression(call)) return null;
    const callee = unwrap(call.expression);
    if (ts.isIdentifier(callee)) return localNames.get(callee.text) ?? null;
    if (
      ts.isPropertyAccessExpression(callee) &&
      ts.isIdentifier(callee.expression) &&
      namespaces.has(callee.expression.text) &&
      candidates.has(callee.name.text)
    ) {
      return callee.name.text;
    }
    return null;
  }

  const isFactoryName = (name) => /^create.*Handler$/i.test(name ?? "");
  const functionNodes = new Map();
  for (const statement of ast.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      functionNodes.set(statement.name.text, statement);
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        const initializer = unwrap(declaration.initializer);
        if (
          ts.isIdentifier(declaration.name) &&
          initializer &&
          (ts.isArrowFunction(initializer) ||
            ts.isFunctionExpression(initializer))
        ) {
          functionNodes.set(declaration.name.text, initializer);
        }
      }
    }
  }

  const factoryWrappers = new Set();
  function isFactoryProducerCall(node) {
    const call = unwrap(node);
    if (!call || !ts.isCallExpression(call)) return false;
    const imported = importedCandidate(call);
    if (isFactoryName(imported)) return true;
    const callee = unwrap(call.expression);
    return ts.isIdentifier(callee) && factoryWrappers.has(callee.text);
  }

  // Helpers such as `handler(fixtures)` legitimately wrap an imported factory.
  // Resolve them to a fixed point without treating factory construction itself
  // as a response-producing handler invocation.
  let changed = true;
  while (changed) {
    changed = false;
    for (const [name, fn] of functionNodes) {
      if (
        !factoryWrappers.has(name) &&
        functionReturnExpressions(fn).some((expression) =>
          containsNode(expression, isFactoryProducerCall),
        )
      ) {
        factoryWrappers.add(name);
        changed = true;
      }
    }
  }

  const factoryValues = new Set();
  function collectFactoryValues(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      isFactoryProducerCall(node.initializer)
    ) {
      factoryValues.add(node.name.text);
    }
    ts.forEachChild(node, collectFactoryValues);
  }
  collectFactoryValues(ast);

  const responseWrappers = new Set();
  function isHandlerResponseCall(node) {
    const call = unwrap(node);
    if (!call || !ts.isCallExpression(call)) return false;
    const imported = importedCandidate(call);
    if (imported && !isFactoryName(imported)) return true;
    const callee = unwrap(call.expression);
    if (ts.isIdentifier(callee)) {
      return (
        factoryValues.has(callee.text) || responseWrappers.has(callee.text)
      );
    }
    return ts.isCallExpression(callee) && isFactoryProducerCall(callee);
  }

  changed = true;
  while (changed) {
    changed = false;
    for (const [name, fn] of functionNodes) {
      if (
        !responseWrappers.has(name) &&
        functionReturnExpressions(fn).some((expression) =>
          containsNode(expression, isHandlerResponseCall),
        )
      ) {
        responseWrappers.add(name);
        changed = true;
      }
    }
  }

  function expressionContainsResponse(expression) {
    return containsNode(expression, isHandlerResponseCall);
  }

  function callbackObservesResponse(callback) {
    const declarations = [];
    const assignments = [];
    const assertionCalls = [];
    function visit(node) {
      if (node !== callback && ts.isFunctionLike(node)) return;
      if (
        ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) &&
        node.initializer
      ) {
        declarations.push({
          name: node.name.text,
          expression: node.initializer,
        });
      }
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        ts.isIdentifier(node.left)
      ) {
        assignments.push({ name: node.left.text, expression: node.right });
      }
      if (isAssertionCall(node, assertionsContext)) assertionCalls.push(node);
      ts.forEachChild(node, visit);
    }
    visit(callback);

    const values = [...declarations, ...assignments];
    const responseDerived = new Set(
      values
        .filter(({ expression }) => expressionContainsResponse(expression))
        .map(({ name }) => name),
    );
    let added = true;
    while (added) {
      added = false;
      for (const { name, expression } of values) {
        if (responseDerived.has(name)) continue;
        const references = referencedIdentifiers(expression);
        if (
          [...references].some((reference) => responseDerived.has(reference))
        ) {
          responseDerived.add(name);
          added = true;
        }
      }
    }

    function dependsOnResponse(expression) {
      if (expressionContainsResponse(expression)) return true;
      return [...referencedIdentifiers(expression)].some((name) =>
        responseDerived.has(name),
      );
    }

    function isBareResponseValue(expression) {
      const value = unwrap(expression);
      return (
        isHandlerResponseCall(value) ||
        (ts.isIdentifier(value) && responseDerived.has(value.text))
      );
    }

    function hasDerivedMember(expression) {
      return containsNode(expression, (node) => {
        if (
          !ts.isPropertyAccessExpression(node) &&
          !ts.isElementAccessExpression(node)
        ) {
          return false;
        }
        return dependsOnResponse(node.expression);
      });
    }

    function substantivelyObserves(assertion) {
      const name = callName(assertion.expression);
      const args = [...assertion.arguments];
      if (name === "assertRejects" || name === "assertThrows") {
        return expressionContainsResponse(assertion);
      }
      if (args.length === 0) return false;

      const unaryAssertion =
        name === "assert" ||
        name === "assertFalse" ||
        name === "assertExists" ||
        name === "expect";
      if (unaryAssertion || args.length === 1) {
        // A Response object is always truthy. Require an asserted status/body
        // member (possibly in a comparison), not `assert(response)`.
        return (
          dependsOnResponse(args[0]) &&
          !isBareResponseValue(args[0]) &&
          hasDerivedMember(args[0])
        );
      }

      // Equality/match/string assertions compare actual and expected in their
      // first two slots. One must derive from the handler and the other must be
      // independent; `assertEquals(response, response)` proves nothing.
      const actualDepends = dependsOnResponse(args[0]);
      const expectedDepends = dependsOnResponse(args[1]);
      return actualDepends !== expectedDepends;
    }

    return assertionCalls.some(substantivelyObserves);
  }

  const callbacks = [];
  function findTests(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.expression.getText(ast) === "Deno" &&
      node.expression.name.text === "test"
    ) {
      for (const argument of node.arguments) {
        const value = unwrap(argument);
        if (
          value &&
          (ts.isArrowFunction(value) || ts.isFunctionExpression(value))
        ) {
          callbacks.push(value);
        }
        if (value && ts.isObjectLiteralExpression(value)) {
          for (const property of value.properties) {
            if (
              ts.isPropertyAssignment(property) &&
              property.name.getText(ast).replace(/["']/g, "") === "fn"
            ) {
              const fn = unwrap(property.initializer);
              if (
                fn &&
                (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))
              ) {
                callbacks.push(fn);
              }
            }
          }
        }
      }
    }
    ts.forEachChild(node, findTests);
  }
  findTests(ast);
  return callbacks.some(callbackObservesResponse);
}

const DEBT_BUCKETS = [
  ["exported_injectable_text_only", "exportedTextOnly"],
  ["exported_hardwired_text_only", "exportedHardwired"],
  ["unexported_text_only", "unexported"],
];

export function readBaseline(text) {
  const baseline = {};
  for (const [key] of DEBT_BUCKETS) {
    const matches = [...text.matchAll(new RegExp(`^${key}=(\\d+)\\s*$`, "gm"))];
    if (matches.length !== 1) return null;
    baseline[key] = Number(matches[0][1]);
  }
  return baseline;
}

export function debtCounts(result) {
  return Object.fromEntries(
    DEBT_BUCKETS.map(([key, resultKey]) => [key, result[resultKey].length]),
  );
}

export function ratchetRegressions(current, baseline) {
  // INV-VERIFY-024 / R121-8: hard-wired and unexported text-only handlers are
  // the same proof debt as GROUP 1. Ratcheting only the already-empty bucket
  // let the motivating unexported serve-closure shape grow forever as INFO.
  return DEBT_BUCKETS.flatMap(([key]) =>
    current[key] > baseline[key]
      ? [{ key, current: current[key], baseline: baseline[key] }]
      : [],
  );
}

function sourceFor(path, sources) {
  return sources?.get(normalize(path)) ?? readFileSync(path, "utf8");
}

/** Pure corpus classifier used by both the live gate and --selftest. */
export function auditCorpus({
  testFiles,
  handlerFiles,
  functionsRoot,
  sources,
}) {
  const normalizedSources = sources ?? null;
  const hasFile = (path) =>
    normalizedSources
      ? normalizedSources.has(normalize(path))
      : existsSync(path);
  const sourceReaderFiles = [];
  const topologyFiles = [];
  const unresolved = [];
  const handlerReaders = new Map();
  const nonHandlerReads = new Set();

  for (const testPath of testFiles) {
    const source = sourceFor(testPath, normalizedSources);
    const reads = sourceReadsIn(testPath, source, { hasFile, functionsRoot });
    if (!reads.isSourceAssertion) continue;
    sourceReaderFiles.push(testPath);
    if (reads.enumeratesFunctionTree) topologyFiles.push(testPath);

    for (const target of reads.targets) {
      const handlerPath = functionIndexFor(target, functionsRoot, hasFile);
      if (!handlerPath) {
        nonHandlerReads.add(testPath);
        continue;
      }
      if (!handlerReaders.has(handlerPath))
        handlerReaders.set(handlerPath, new Set());
      handlerReaders.get(handlerPath).add(testPath);
    }
    if (reads.unresolved.length > 0) {
      unresolved.push({ testPath, expressions: reads.unresolved });
    }
  }

  const classifications = {
    exportedTextOnly: [],
    exportedBehavioural: [],
    exportedHardwired: [],
    unexported: [],
  };
  for (const [handlerPath, readers] of [...handlerReaders.entries()].sort()) {
    const implementation = classifyImplementation(
      handlerPath,
      sourceFor(handlerPath, normalizedSources),
    );
    const behaviouralTests =
      implementation.kind === "exported-injectable"
        ? testFiles.filter((testPath) =>
            hasBehaviouralInvocation(
              testPath,
              sourceFor(testPath, normalizedSources),
              handlerPath,
              implementation.names,
              hasFile,
            ),
          )
        : [];
    const entry = {
      handlerPath,
      readers: [...readers].sort(),
      behaviouralTests,
      reason: implementation.reason,
    };
    if (implementation.kind === "exported-injectable") {
      classifications[
        behaviouralTests.length > 0 ? "exportedBehavioural" : "exportedTextOnly"
      ].push(entry);
    } else if (implementation.kind === "exported-hardwired") {
      classifications.exportedHardwired.push(entry);
    } else {
      classifications.unexported.push(entry);
    }
  }

  const bucketedReaders = new Set([
    ...topologyFiles,
    ...nonHandlerReads,
    ...unresolved.map((item) => item.testPath),
    ...[...handlerReaders.values()].flatMap((readers) => [...readers]),
  ]);
  const unclassifiedSourceReaders = sourceReaderFiles.filter(
    (testPath) => !bucketedReaders.has(testPath),
  );

  return {
    ...classifications,
    sourceReaderFiles: sourceReaderFiles.sort(),
    topologyFiles: [...new Set(topologyFiles)].sort(),
    nonHandlerReads: [...nonHandlerReads].sort(),
    unresolved,
    unclassifiedSourceReaders,
    testFileCount: testFiles.length,
    handlerFileCount: handlerFiles.length,
  };
}

const SELFTEST_CASES = [
  {
    name: "text assertion over an exported injectable handler is debt",
    run: () => {
      const result = fixtureAudit({ behavioural: false });
      return result.exportedTextOnly.length === 1;
    },
  },
  {
    name: "the neutered guard blind spot remains text-only debt",
    run: () => {
      const result = fixtureAudit({ behavioural: false, neutered: true });
      return result.exportedTextOnly.length === 1;
    },
  },
  {
    name: "an async disk-enumerated class assertion is independently exempt",
    run: () => {
      const result = fixtureAudit({ text: false, topology: "async" });
      return (
        result.topologyFiles.length === 1 &&
        result.sourceReaderFiles.length === 1 &&
        result.exportedBehavioural.length === 0 &&
        result.exportedTextOnly.length === 0 &&
        result.exportedHardwired.length === 0 &&
        result.unexported.length === 0 &&
        result.unresolved.length === 0
      );
    },
  },
  {
    name: "Deno.readDirSync topology is independently exempt",
    run: () => {
      const result = fixtureAudit({ text: false, topology: "deno-sync" });
      return (
        result.topologyFiles.length === 1 && result.unresolved.length === 0
      );
    },
  },
  {
    name: "Node readdirSync topology is independently exempt",
    run: () => {
      const result = fixtureAudit({ text: false, topology: "node-sync" });
      return (
        result.topologyFiles.length === 1 && result.unresolved.length === 0
      );
    },
  },
  {
    name: "an unrelated directory read cannot launder an unresolved text proof",
    run: () => {
      const result = fixtureAudit({ text: "unused-enumeration" });
      return (
        result.topologyFiles.length === 0 && result.unresolved.length === 1
      );
    },
  },
  {
    name: "a fixed handler read inside a real directory loop is not topology",
    run: () => {
      const result = fixtureAudit({ text: false, topology: "fixed" });
      return (
        result.topologyFiles.length === 0 &&
        result.exportedTextOnly.length === 1
      );
    },
  },
  {
    name: "a fixed imported read inside a directory loop is not topology",
    run: () => {
      const result = fixtureAudit({
        text: false,
        topology: "imported-fixed",
      });
      return (
        result.topologyFiles.length === 0 &&
        result.exportedTextOnly.length === 1
      );
    },
  },
  {
    name: "a known read cannot hide a second unresolved implementation read",
    run: () => {
      const result = fixtureAudit({ text: "known-and-unknown" });
      return (
        result.exportedTextOnly.length === 1 && result.unresolved.length === 1
      );
    },
  },
  {
    name: "object-destructured fixed inventories resolve every handler path",
    run: () => {
      const result = fixtureAudit({ text: "object-inventory" });
      return (
        result.exportedTextOnly.length === 1 && result.unresolved.length === 0
      );
    },
  },
  {
    name: "an invoked handler with an observed response is behavioural proof",
    run: () => {
      const result = fixtureAudit({ behavioural: true });
      return (
        result.exportedBehavioural.length === 1 &&
        result.exportedTextOnly.length === 0
      );
    },
  },
  {
    name: "a handler call followed by assert(true) is still text-only debt",
    run: () => {
      const result = fixtureAudit({ behavioural: "unobserved" });
      return (
        result.exportedTextOnly.length === 1 &&
        result.exportedBehavioural.length === 0
      );
    },
  },
  {
    name: "a response self-comparison is not an observation",
    run: () => {
      const result = fixtureAudit({ behavioural: "self-comparison" });
      return result.exportedTextOnly.length === 1;
    },
  },
  {
    name: "bare response truthiness is not an observation",
    run: () => {
      const result = fixtureAudit({ behavioural: "truthy-response" });
      return result.exportedTextOnly.length === 1;
    },
  },
  {
    name: "an unrelated property named response does not inherit dataflow",
    run: () => {
      const result = fixtureAudit({ behavioural: "property-name" });
      return result.exportedTextOnly.length === 1;
    },
  },
  {
    name: "constructing an exported handler factory is not behavioural proof",
    run: () => {
      const result = fixtureAudit({
        factory: true,
        behavioural: "constructed",
      });
      return (
        result.exportedTextOnly.length === 1 &&
        result.exportedBehavioural.length === 0
      );
    },
  },
  {
    name: "invoking a factory result and observing its response is proof",
    run: () => {
      const result = fixtureAudit({ factory: true, behavioural: "factory" });
      return (
        result.exportedBehavioural.length === 1 &&
        result.exportedTextOnly.length === 0
      );
    },
  },
  {
    name: "a deps-named second parameter is a structural injection seam",
    run: () => fixtureAudit({ seamName: "deps" }).exportedTextOnly.length === 1,
  },
  {
    name: "an options-named second parameter is a structural injection seam",
    run: () =>
      fixtureAudit({ seamName: "options" }).exportedTextOnly.length === 1,
  },
  {
    name: "an export without a dependency seam stays ratcheted debt",
    run: () => {
      const result = fixtureAudit({ hardwired: true });
      return (
        result.exportedHardwired.length === 1 &&
        result.exportedTextOnly.length === 0
      );
    },
  },
  {
    name: "an unrelated import.meta.main mention does not guard serve",
    run: () => {
      const result = fixtureAudit({ unrelatedMainGuard: true });
      return result.exportedHardwired.length === 1;
    },
  },
  {
    name: "an inverted import.meta.main condition does not guard serve",
    run: () => {
      const result = fixtureAudit({ invertedMainGuard: true });
      return result.exportedHardwired.length === 1;
    },
  },
  {
    name: "a helper called by a live serve closure is not promoted to handler",
    run: () => {
      const result = fixtureAudit({ helperInServeClosure: true });
      return (
        result.unexported.length === 1 && result.exportedTextOnly.length === 0
      );
    },
  },
  {
    name: "an inline serve closure stays ratcheted unexported debt",
    run: () => {
      const result = fixtureAudit({ inline: true });
      return (
        result.unexported.length === 1 && result.exportedTextOnly.length === 0
      );
    },
  },
  {
    name: "GROUP 2 growth fails its independent behavioural-proof ratchet",
    run: () => {
      const current = debtCounts(fixtureAudit({ hardwired: true }));
      const baseline = { ...current, exported_hardwired_text_only: 0 };
      const regressions = ratchetRegressions(current, baseline);
      return (
        regressions.length === 1 &&
        regressions[0].key === "exported_hardwired_text_only"
      );
    },
  },
  {
    name: "GROUP 3 growth fails its independent behavioural-proof ratchet",
    run: () => {
      const current = debtCounts(fixtureAudit({ inline: true }));
      const baseline = { ...current, unexported_text_only: 0 };
      const regressions = ratchetRegressions(current, baseline);
      return (
        regressions.length === 1 &&
        regressions[0].key === "unexported_text_only"
      );
    },
  },
  {
    name: "one bucket decreasing cannot subsidize another bucket increasing",
    run: () => {
      const regressions = ratchetRegressions(
        {
          exported_injectable_text_only: 0,
          exported_hardwired_text_only: 0,
          unexported_text_only: 1,
        },
        {
          exported_injectable_text_only: 0,
          exported_hardwired_text_only: 1,
          unexported_text_only: 0,
        },
      );
      return (
        regressions.length === 1 &&
        regressions[0].key === "unexported_text_only"
      );
    },
  },
  {
    name: "a legacy one-counter baseline cannot disable GROUP 2 and GROUP 3",
    run: () => readBaseline("exported_injectable_text_only=0\n") === null,
  },
  {
    name: "assertExists over source text is detected",
    run: () => {
      const result = fixtureAudit({ text: "assert-exists" });
      return (
        result.sourceReaderFiles.length === 1 &&
        result.exportedTextOnly.length === 1
      );
    },
  },
  {
    name: "source.includes behind an imported read helper is detected",
    run: () => {
      const result = fixtureAudit({ text: "imported-helper" });
      return (
        result.sourceReaderFiles.length === 1 &&
        result.exportedTextOnly.length === 1
      );
    },
  },
  {
    name: "an unrelated direct read cannot suppress imported-helper detection",
    run: () => {
      const result = fixtureAudit({ text: "mixed-helper" });
      return (
        result.exportedTextOnly.length === 1 &&
        result.nonHandlerReads.length === 1
      );
    },
  },
  {
    name: "directory URL pathname concatenation resolves and stays conserved",
    run: () => {
      const result = fixtureAudit({ text: "directory-pathname" });
      return (
        result.exportedTextOnly.length === 1 &&
        result.unresolved.length === 0 &&
        result.unclassifiedSourceReaders.length === 0
      );
    },
  },
];

function fixtureAudit(options = {}) {
  const root = normalize("/fixture/functions");
  const handler = normalize(join(root, "pay", "index.ts"));
  const textTest = normalize(join(root, "pay", "guard_test.ts"));
  const behaviourTest = normalize(join(root, "pay", "handler_test.ts"));
  const topologyTest = normalize(join(root, "_shared", "topology_test.ts"));
  const condition = options.neutered
    ? 'if (false && wholeUnitRejection) return new Response("bad", { status: 400 });'
    : 'if (wholeUnitRejection) return new Response("bad", { status: 400 });';
  const seamName = options.seamName ?? "dependencyOverrides";
  let implementation = [
    "const wholeUnitRejection = true;",
    `export const handlePay = async (req: Request, ${seamName}: unknown = {}) => {`,
    `  ${condition}`,
    '  return new Response("ok");',
    "};",
    "if (import.meta.main) serve(handlePay);",
  ].join("\n");
  if (options.factory) {
    implementation = [
      "const wholeUnitRejection = true;",
      "export function createPayHandler(options: unknown = {}) {",
      "  return async (req: Request) => {",
      `    ${condition}`,
      '    return new Response("ok");',
      "  };",
      "}",
      "export const handlePay = createPayHandler();",
      "if (import.meta.main) serve(handlePay);",
    ].join("\n");
  }
  if (options.unrelatedMainGuard) {
    implementation = implementation.replace(
      "if (import.meta.main) serve(handlePay);",
      'if (import.meta.main) console.log("main");\nserve(handlePay);',
    );
  }
  if (options.invertedMainGuard) {
    implementation = implementation.replace(
      "if (import.meta.main) serve(handlePay);",
      "if (!import.meta.main) serve(handlePay);",
    );
  }
  if (options.helperInServeClosure) {
    implementation = [
      "export async function authenticate(req: Request, deps: unknown = {}) {",
      "  return true;",
      "}",
      "if (import.meta.main) serve(async (req: Request) => {",
      "  await authenticate(req, {});",
      '  return new Response("live wrapper");',
      "});",
    ].join("\n");
  }
  if (options.hardwired) {
    implementation = [
      "export const handlePay = async (req: Request) => {",
      '  await fetch("https://provider.invalid");',
      '  return new Response("ok");',
      "};",
      "if (import.meta.main) serve(handlePay);",
    ].join("\n");
  }
  if (options.inline) {
    implementation = [
      "if (import.meta.main) serve(async (req: Request) => {",
      "  return new Response(req.method);",
      "});",
    ].join("\n");
  }
  const sources = new Map([[handler, implementation]]);
  const testFiles = [];
  if (options.text !== false) {
    let textSource = [
      'const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));',
      'Deno.test("guard exists", () => assert(source.includes("wholeUnitRejection")));',
    ].join("\n");
    if (options.text === "unused-enumeration") {
      textSource = [
        'const root = new URL("../", import.meta.url);',
        "void Deno.readDir(root);",
        'const dynamicName = Deno.env.get("HANDLER_UNDER_TEST");',
        "const source = await Deno.readTextFile(new URL(`../${dynamicName}/index.ts`, import.meta.url));",
        'Deno.test("guard exists", () => assert(source.includes("wholeUnitRejection")));',
      ].join("\n");
    }
    if (options.text === "known-and-unknown") {
      textSource = [
        'const known = await Deno.readTextFile(new URL("./index.ts", import.meta.url));',
        'const dynamicName = Deno.env.get("OTHER_HANDLER");',
        "const unknown = await Deno.readTextFile(new URL(`../${dynamicName}/index.ts`, import.meta.url));",
        'Deno.test("both guards", () => {',
        '  assert(known.includes("wholeUnitRejection"));',
        '  assert(unknown.includes("wholeUnitRejection"));',
        "});",
      ].join("\n");
    }
    if (options.text === "object-inventory") {
      textSource = [
        'const handlers = [{ fn: "pay", guard: "wholeUnitRejection" }];',
        "async function read(fn: string) {",
        "  return await Deno.readTextFile(new URL(`../${fn}/index.ts`, import.meta.url));",
        "}",
        "for (const { fn, guard } of handlers) {",
        "  Deno.test(`guard ${fn}`, async () => {",
        "    const source = await read(fn);",
        "    assert(source.includes(guard));",
        "  });",
        "}",
      ].join("\n");
    }
    if (options.text === "assert-exists") {
      textSource = [
        'import { assertExists } from "https://deno.land/std@0.220.0/assert/mod.ts";',
        'const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));',
        'Deno.test("guard exists", () => assertExists(source.match(/wholeUnitRejection/)));',
      ].join("\n");
    }
    if (options.text === "imported-helper") {
      textSource = [
        'import { readSiblingSource } from "./source-reader.ts";',
        'Deno.test("guard exists", async () => {',
        "  const source = await readSiblingSource();",
        '  assert(source.includes("wholeUnitRejection"));',
        "});",
      ].join("\n");
    }
    if (options.text === "mixed-helper") {
      const helper = normalize(join(root, "_shared", "helper.ts"));
      sources.set(helper, 'export const helper = "text";');
      textSource = [
        'import { readSiblingSource } from "./source-reader.ts";',
        'const helperSource = await Deno.readTextFile(new URL("../_shared/helper.ts", import.meta.url));',
        'Deno.test("both sources", async () => {',
        "  const source = await readSiblingSource();",
        '  assert(helperSource.includes("helper"));',
        '  assert(source.includes("wholeUnitRejection"));',
        "});",
      ].join("\n");
    }
    if (options.text === "directory-pathname") {
      textSource = [
        'const dir = new URL(".", import.meta.url).pathname;',
        "const source = await Deno.readTextFile(`${dir}index.ts`);",
        'Deno.test("guard exists", () => assert(source.includes("wholeUnitRejection")));',
      ].join("\n");
    }
    sources.set(textTest, textSource);
    testFiles.push(textTest);
  }
  if (options.behavioural) {
    let behaviourSource = [
      'import { handlePay } from "./index.ts";',
      'Deno.test("rejects", async () => {',
      '  const response = await handlePay(new Request("https://x"), { fetcher: async () => {} });',
      "  assertEquals(response.status, 400);",
      "});",
    ].join("\n");
    if (options.behavioural === "unobserved") {
      behaviourSource = [
        'import { handlePay } from "./index.ts";',
        'Deno.test("does not observe", async () => {',
        '  await handlePay(new Request("https://x"), {});',
        "  assert(true);",
        "});",
      ].join("\n");
    }
    if (options.behavioural === "self-comparison") {
      behaviourSource = [
        'import { handlePay } from "./index.ts";',
        'Deno.test("tautology", async () => {',
        '  const response = await handlePay(new Request("https://x"), {});',
        "  assertEquals(response, response);",
        "});",
      ].join("\n");
    }
    if (options.behavioural === "truthy-response") {
      behaviourSource = [
        'import { handlePay } from "./index.ts";',
        'Deno.test("truthiness", async () => {',
        '  const response = await handlePay(new Request("https://x"), {});',
        "  assert(response);",
        "});",
      ].join("\n");
    }
    if (options.behavioural === "property-name") {
      behaviourSource = [
        'import { handlePay } from "./index.ts";',
        'Deno.test("unrelated property", async () => {',
        '  const response = await handlePay(new Request("https://x"), {});',
        "  const unrelated = { response: 42 };",
        "  assertEquals(unrelated.response, 42);",
        "});",
      ].join("\n");
    }
    if (options.behavioural === "constructed") {
      behaviourSource = [
        'import { createPayHandler } from "./index.ts";',
        'Deno.test("only constructs", () => {',
        "  const handler = createPayHandler({});",
        "  assert(handler);",
        "});",
      ].join("\n");
    }
    if (options.behavioural === "factory") {
      behaviourSource = [
        'import { createPayHandler } from "./index.ts";',
        "function handler(fixtures: unknown) {",
        "  return createPayHandler(fixtures);",
        "}",
        'Deno.test("observes factory result", async () => {',
        '  const response = await handler({})(new Request("https://x"));',
        "  const body = await response.text();",
        "  assertEquals(response.status, 400);",
        '  assertEquals(body, "bad");',
        "});",
      ].join("\n");
    }
    sources.set(behaviourTest, behaviourSource);
    testFiles.push(behaviourTest);
  }
  if (options.topology) {
    if (options.topology === "imported-fixed") {
      sources.set(
        topologyTest,
        [
          'import { readSiblingSource } from "./source-reader.ts";',
          'const root = new URL("../", import.meta.url);',
          'Deno.test("fixed helper in loop", async () => {',
          "  for await (const entry of Deno.readDir(root)) {",
          '    const source = await readSiblingSource("pay");',
          '    assert(source.includes("wholeUnitRejection"));',
          "  }",
          "});",
        ].join("\n"),
      );
      testFiles.push(topologyTest);
      return auditCorpus({
        testFiles,
        handlerFiles: [handler],
        functionsRoot: root,
        sources,
      });
    }
    const enumerate =
      options.topology === "async"
        ? "for await (const entry of Deno.readDir(root)) {"
        : options.topology === "deno-sync"
          ? "for (const entry of Deno.readDirSync(root)) {"
          : "for (const entry of readdirSync(root)) {";
    const entryName = options.topology === "node-sync" ? "entry" : "entry.name";
    const read =
      options.topology === "fixed"
        ? 'await Deno.readTextFile(new URL("../pay/index.ts", import.meta.url))'
        : options.topology === "async"
          ? `await Deno.readTextFile(new URL(\`../\${${entryName}}/index.ts\`, import.meta.url))`
          : `Deno.readTextFileSync(new URL(\`../\${${entryName}}/index.ts\`, import.meta.url))`;
    sources.set(
      topologyTest,
      [
        'const root = new URL("../", import.meta.url);',
        'Deno.test("class", async () => {',
        `  ${enumerate}`,
        `    const source = ${read};`,
        '    assert(!source.includes("Math.round(amount)"));',
        "  }",
        "});",
      ].join("\n"),
    );
    testFiles.push(topologyTest);
  }
  return auditCorpus({
    testFiles,
    handlerFiles: [handler],
    functionsRoot: root,
    sources,
  });
}

export function selftest() {
  return SELFTEST_CASES.flatMap((test) => {
    try {
      return test.run() ? [] : [`${test.name}: classification was wrong`];
    } catch (error) {
      return [`${test.name}: threw ${error.message}`];
    }
  });
}

function printEntries(label, entries) {
  console.log(`  ${label}: ${entries.length}`);
  for (const entry of entries) {
    console.log(
      `    ${displayPath(entry.handlerPath)} — ${entry.reason}; source readers: ` +
        entry.readers.map(displayPath).join(", "),
    );
  }
}

function displayPath(path) {
  const shown = relative(process.cwd(), path);
  return shown && !shown.startsWith("..") ? shown : path;
}

function main() {
  const selftestFailures = selftest();
  if (selftestFailures.length > 0) {
    console.error("FAIL: behavioural-proof classifier selftest failed —");
    selftestFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes("--selftest")) {
    console.log(
      `PASS: behavioural-proof selftest — ${SELFTEST_CASES.length} shapes classified correctly`,
    );
    return;
  }

  const files = walkFiles(FUNCTIONS_ROOT).sort();
  const testFiles = files.filter((path) => /_test\.ts$/.test(path));
  const handlerFiles = files.filter(
    (path) =>
      basename(path) === "index.ts" &&
      dirname(path) !== join(FUNCTIONS_ROOT, "_shared"),
  );
  if (testFiles.length < MIN_FILES) {
    console.error(
      `FAIL: scanned only ${testFiles.length} edge test files (floor ${MIN_FILES}) — ` +
        "the tree or *_test.ts discovery changed, so an empty walk is not a pass.",
    );
    process.exit(1);
  }
  if (handlerFiles.length < MIN_HANDLER_FILES) {
    console.error(
      `FAIL: scanned only ${handlerFiles.length} handler entrypoints ` +
        `(floor ${MIN_HANDLER_FILES}) — handler discovery is vacuous.`,
    );
    process.exit(1);
  }

  const result = auditCorpus({
    testFiles,
    handlerFiles,
    functionsRoot: FUNCTIONS_ROOT,
  });
  if (result.unclassifiedSourceReaders.length > 0) {
    console.error(
      "FAIL: source-reading tests vanished from every handler/topology/debt " +
        "bucket; the measured corpus must be conserved (INV-VERIFY-002):",
    );
    result.unclassifiedSourceReaders.forEach((path) =>
      console.error(`  ${displayPath(path)}`),
    );
    process.exit(1);
  }
  if (result.unresolved.length > 0) {
    console.error(
      "FAIL: source-reading tests could not be resolved to an implementation; " +
        "an unknown spelling must not disappear from this gate (INV-VERIFY-011):",
    );
    for (const item of result.unresolved) {
      console.error(
        `  ${displayPath(item.testPath)}: ${item.expressions.join(" | ")}`,
      );
    }
    process.exit(1);
  }

  const current = debtCounts(result);
  let baseline;
  try {
    baseline = readBaseline(readFileSync(BASELINE_FILE, "utf8"));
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
          const value = readBaseline(text);
          if (value === null) throw new Error("missing one or more debt counters");
          return value;
        },
        compare: (next, prior) =>
          compareCounterDebt(next, prior, DEBT_BUCKETS.map(([key]) => key)),
        serialize: (next) => [
          "# INV-VERIFY-024 detector debt. These independent counters may only decrease.",
          ...DEBT_BUCKETS.map(([key]) => `${key}=${next[key]}`),
          "",
        ].join("\n"),
        label: "behavioural-proof debt baseline",
      });
    } catch (error) {
      console.error(`FAIL: ${error.message}`);
      process.exit(1);
    }
    console.log(
      `baseline ${transition.changed ? "tightened" : "unchanged"} -> ` +
        DEBT_BUCKETS.map(([key]) => `${key}=${current[key]}`).join(", "),
    );
    return;
  }

  if (baseline === null) {
    console.error(
      `FAIL: ${BASELINE_FILE} is missing or malformed — all three debt counters are required.`,
    );
    process.exit(1);
  }

  console.log(
    `behavioural proofs: ${result.testFileCount} test files and ` +
      `${result.handlerFileCount} handlers scanned; ` +
      `${result.sourceReaderFiles.length} source-reading test files`,
  );
  console.log(
    `  GROUP 1 exported + injectable, text-only: ` +
      `${current.exported_injectable_text_only} ` +
      `(baseline ${baseline.exported_injectable_text_only})`,
  );
  result.exportedTextOnly.forEach((entry) =>
    console.log(
      `    ${displayPath(entry.handlerPath)} <- ` +
        entry.readers.map(displayPath).join(", "),
    ),
  );
  printEntries(
    `GROUP 2 exported but hard-wired (baseline ${baseline.exported_hardwired_text_only})`,
    result.exportedHardwired,
  );
  printEntries(
    `GROUP 3 unexported handler (baseline ${baseline.unexported_text_only})`,
    result.unexported,
  );
  console.log(
    `  INFO CLASS/TOPOLOGY source checks: ${result.topologyFiles.length}` +
      (result.topologyFiles.length > 0
        ? ` — ${result.topologyFiles.map(displayPath).join(", ")}`
        : ""),
  );
  console.log(
    `  INFO exported handlers with behavioural proof: ` +
      `${result.exportedBehavioural.length}`,
  );
  if (result.nonHandlerReads.length > 0) {
    console.log(
      `  INFO source-reading tests aimed only at non-handler helpers: ` +
        `${result.nonHandlerReads.length}`,
    );
  }

  const regressions = ratchetRegressions(current, baseline);
  if (regressions.length > 0) {
    console.error(
      "FAIL: behavioural-proof debt increased. Every handler bucket is " +
        "independently ratcheted (INV-VERIFY-024):",
    );
    regressions.forEach(({ key, current: value, baseline: floor }) =>
      console.error(`  ${key}: ${value} > ${floor}`),
    );
    console.error(
      "  Invoke the production handler and assert its response/effect; do not " +
        "settle for source text.",
    );
    process.exit(1);
  }
  for (const [key] of DEBT_BUCKETS) {
    if (current[key] < baseline[key]) {
      console.log(
        `  RESOLVED ${key} since baseline: ${baseline[key] - current[key]}; ` +
          "tighten with node scripts/check-behavioural-proofs.mjs --update",
      );
    }
  }
  console.log("PASS");
}

if (import.meta.url === `file://${process.argv[1]}`) main();
