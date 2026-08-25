#!/usr/bin/env node

/**
 * INV-TRUTH-004 capped-result completeness ratchet.
 *
 * Detects a bounded server/API read (`limit`, Prisma `take`, or a page-size
 * argument) whose returned collection is subsequently counted, summed, or
 * diffed as though it were complete.  This is intentionally separate from
 * scan-unbounded-materialization.mjs: one guard rejects dishonest prefixes,
 * while the other rejects unsafe attempts to materialise everything.
 *
 * Usage:
 *   node scripts/scan-capped-result-completeness.mjs --selftest
 *   node scripts/scan-capped-result-completeness.mjs
 *   node scripts/scan-capped-result-completeness.mjs --print-baseline
 */

import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const BASELINE_PATH = path.join(
  ROOT,
  "scripts/.capped-result-completeness-baseline.json",
);

const SURFACES = {
  backend: {
    root: "backend/src",
    extensions: new Set([".ts"]),
    minimumFiles: 1800,
    minimumCapSites: 300,
    language: "typescript",
  },
  portal: {
    root: "apps/portal/src",
    extensions: new Set([".ts", ".tsx"]),
    minimumFiles: 2200,
    minimumCapSites: 90,
    language: "typescript",
  },
  flutter: {
    root: "apps/flutter/lib",
    extensions: new Set([".dart"]),
    minimumFiles: 300,
    minimumCapSites: 12,
    language: "dart",
  },
  edge: {
    root: "supabase/functions",
    extensions: new Set([".ts"]),
    minimumFiles: 180,
    minimumCapSites: 25,
    language: "typescript",
  },
};

const CAP_KEYS = new Set([
  "limit",
  "take",
  "pagesize",
  "page_size",
  "perpage",
  "per_page",
  "maxresults",
  "max_results",
]);
const CAP_MEMBERS = new Set(["limit", "range"]);
const SERVER_CALL_RE =
  /(?:^|[^a-z])(api|client|http|dio|prisma|supabase|repository|repo|service|request|fetch|get|list|search|query|findmany|loadpage|fetchpage)(?:[^a-z]|$)/i;
const COMPLETE_CALL_RE =
  /(?:fetch|load|read|collect|paginate|exhaust)(?:all|complete)|(?:all|complete)(?:rows|pages|records)|stablekeysetrows/i;
const COLLECTION_MEMBERS = new Set([
  "data",
  "items",
  "rows",
  "results",
  "records",
  "entries",
  "users",
  "nodes",
  "edges",
]);
const COLLECTION_TRANSFORMS = new Set([
  "map",
  "flatmap",
  "filter",
  "slice",
  "tolist",
  "toarray",
  "where",
]);
const AGGREGATORS = new Set([
  "reduce",
  "fold",
  "sum",
  "sumby",
  "countby",
  "difference",
  "differenceby",
  "subtract",
]);
const COMPLETENESS_MARKER_RE =
  /^(?:has_?more|more_?available|truncated|may_?be_?truncated|is_?truncated|partial|is_?partial|complete|is_?complete|next_?(?:cursor|page|token)|continuation_?(?:cursor|token))$/i;
const COMPLETE_CLAIM_RE =
  /(?:^|_)(?:total|total_count|count|sum|subtotal|difference|diff|delta|missing|remaining|unmatched|removed|deleted|orphaned|absent)(?:$|_)/i;
const PAGE_LOCAL_RE =
  /(?:^|_)(?:page|batch|returned|loaded|visible|displayed|fetched|slice|window|partial|sample)(?:$|_)/i;
const DIFF_CLAIM_RE =
  /(?:^|_)(?:difference|diff|delta|missing|remaining|unmatched|removed|deleted|orphaned|absent)(?:$|_)/i;
const EXCLUDED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".dart_tool",
  ".git",
]);

function toSnake(value) {
  return String(value ?? "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function isCompleteClaim(name) {
  const normalized = toSnake(name);
  return COMPLETE_CLAIM_RE.test(normalized) && !PAGE_LOCAL_RE.test(normalized);
}

function isDifferenceClaim(name) {
  return DIFF_CLAIM_RE.test(toSnake(name));
}

function normalizeSnippet(value) {
  return value.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "")
    .replace(/\s+/g, " ").trim().slice(0, 500);
}

function shortHash(value) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

function eligibleFile(relativePath, extensions) {
  const extension = path.extname(relativePath);
  if (!extensions.has(extension)) return false;
  const unix = relativePath.replaceAll(path.sep, "/");
  if (/(?:^|\/)(?:test|tests|__tests__|fixtures?)(?:\/|$)/i.test(unix)) {
    return false;
  }
  return !/(?:_test|\.test|\.spec|\.stories)\.(?:ts|tsx|dart)$/i.test(unix);
}

function walkFiles(directory, extensions, output = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && EXCLUDED_DIRS.has(entry.name)) continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walkFiles(absolute, extensions, output);
    else if (eligibleFile(absolute, extensions)) output.push(absolute);
  }
  return output;
}

function unwrapTs(node) {
  let current = node;
  while (
    current &&
    (ts.isAwaitExpression(current) ||
      ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isNonNullExpression(current) ||
      ts.isSatisfiesExpression?.(current))
  ) {
    current = current.expression;
  }
  return current;
}

function tsPropertyName(node) {
  if (!node) return "";
  if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) return node.text;
  if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) return node.text;
  if (ts.isComputedPropertyName(node) && ts.isStringLiteralLike(node.expression)) {
    return node.expression.text;
  }
  return "";
}

function tsCalleeName(call, sourceFile) {
  return normalizeSnippet(call.expression.getText(sourceFile)).toLowerCase();
}

function findTsCapProperty(node) {
  if (!node) return null;
  // Cap options owned by a callback are evidence for that callback's query,
  // not for the outer transaction/pager call which merely receives it.
  if (isTsFunctionLike(node)) return null;
  if (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) {
    const name = toSnake(tsPropertyName(node.name));
    if (CAP_KEYS.has(name.replaceAll("_", "")) || CAP_KEYS.has(name)) {
      return { name, node };
    }
  }
  let answer = null;
  ts.forEachChild(node, (child) => {
    if (!answer) answer = findTsCapProperty(child);
  });
  return answer;
}

function tsInputCardinalityBound(call, property) {
  if (
    property.name !== "take" ||
    !ts.isPropertyAssignment(property.node)
  ) return false;
  const cap = unwrapTs(property.node.initializer);
  if (
    !ts.isPropertyAccessExpression(cap) || cap.name.text !== "length" ||
    !ts.isIdentifier(cap.expression)
  ) return false;
  const cardinalityName = cap.expression.text;
  let matchingInPredicate = false;
  for (const argument of call.arguments) {
    function visit(node) {
      if (matchingInPredicate) return;
      if (
        ts.isPropertyAssignment(node) &&
        toSnake(tsPropertyName(node.name)) === "in" &&
        ts.isIdentifier(unwrapTs(node.initializer)) &&
        unwrapTs(node.initializer).text === cardinalityName
      ) {
        matchingInPredicate = true;
        return;
      }
      ts.forEachChild(node, visit);
    }
    visit(argument);
  }
  return matchingInPredicate;
}

function tsCapEvidence(expression, sourceFile) {
  const root = unwrapTs(expression);
  if (
    root && ts.isCallExpression(root) &&
    COMPLETE_CALL_RE.test(tsCalleeName(root, sourceFile))
  ) return null;
  let answer = null;
  function visit(node) {
    if (answer || !node) return;
    if (ts.isCallExpression(node)) {
      const callee = tsCalleeName(node, sourceFile);
      if (COMPLETE_CALL_RE.test(callee)) return;
      const member = ts.isPropertyAccessExpression(node.expression)
        ? node.expression.name.text.toLowerCase()
        : "";
      if (CAP_MEMBERS.has(member)) {
        answer = { kind: member, node };
        return;
      }
      const property = node.arguments.map(findTsCapProperty).find(Boolean);
      if (
        property &&
        (member === "findmany" || SERVER_CALL_RE.test(callee)) &&
        !tsInputCardinalityBound(node, property)
      ) {
        answer = { kind: property.name, node };
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  return answer;
}

function tsCapBindingNames(name, evidence, initializer) {
  if (ts.isIdentifier(name)) return [name.text];
  if (ts.isObjectBindingPattern(name)) {
    const responseScalars = new Set([
      "count", "error", "meta", "pagination", "status", "headers", "total",
    ]);
    const preferred = name.elements.filter((element) => {
      const property = toSnake(tsPropertyName(element.propertyName) ||
        (ts.isIdentifier(element.name) ? element.name.text : ""));
      return COLLECTION_MEMBERS.has(property);
    });
    const candidates = preferred.length
      ? preferred
      : name.elements.filter((element) => {
        const property = toSnake(tsPropertyName(element.propertyName) ||
          (ts.isIdentifier(element.name) ? element.name.text : ""));
        return !responseScalars.has(property);
      });
    return candidates.flatMap((element) => tsBindingNames(element.name));
  }
  if (ts.isArrayBindingPattern(name)) {
    let current = evidence.node;
    while (current && current !== initializer) {
      if (ts.isArrayLiteralExpression(current)) {
        const index = current.elements.findIndex((element) =>
          evidence.node.pos >= element.pos && evidence.node.end <= element.end
        );
        const binding = index >= 0 ? name.elements[index] : undefined;
        if (binding && !ts.isOmittedExpression(binding)) {
          return tsBindingNames(binding.name);
        }
      }
      current = current.parent;
    }
  }
  return tsBindingNames(name);
}

function tsBindingNames(name, output = []) {
  if (ts.isIdentifier(name)) output.push(name.text);
  else {
    for (const element of name.elements) {
      if (!ts.isOmittedExpression(element)) tsBindingNames(element.name, output);
    }
  }
  return output;
}

function isTsFunctionLike(node) {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node)
  );
}

function tsScopeName(scope) {
  if (ts.isSourceFile(scope)) return "module";
  if (scope.name) return tsPropertyName(scope.name) || "anonymous";
  const parent = scope.parent;
  if (
    parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)
  ) return parent.name.text;
  return "anonymous";
}

function walkTsScope(scope, callback) {
  function visit(node) {
    if (node !== scope && isTsFunctionLike(node)) return;
    callback(node);
    ts.forEachChild(node, visit);
  }
  visit(scope);
}

function collectTsScopes(sourceFile) {
  const scopes = [sourceFile];
  function visit(node) {
    if (isTsFunctionLike(node)) scopes.push(node);
    ts.forEachChild(node, visit);
  }
  ts.forEachChild(sourceFile, visit);
  return scopes;
}

function tsExpressionIdentifiers(node, output = new Set()) {
  if (!node) return output;
  if (ts.isIdentifier(node)) output.add(node.text);
  // TypeScript's forEachChild stops when a callback returns a truthy value.
  // Use a block callback so the Set returned by the recursive call cannot
  // accidentally turn this full-tree walk into a first-child walk.
  ts.forEachChild(node, (child) => {
    tsExpressionIdentifiers(child, output);
  });
  return output;
}

function tsReferencesProvenance(node, provenance) {
  for (const name of tsExpressionIdentifiers(node)) {
    if (provenance.has(name)) return true;
  }
  return false;
}

function tsOriginsFor(node, provenance) {
  const origins = new Map();
  for (const name of tsExpressionIdentifiers(node)) {
    for (const origin of provenance.get(name) ?? []) {
      origins.set(`${origin.kind}:${origin.node.pos}`, origin);
    }
  }
  return [...origins.values()];
}

function tsIsCollectionAlias(expression, provenance) {
  const node = unwrapTs(expression);
  if (!node || !tsReferencesProvenance(node, provenance)) return false;
  if (ts.isIdentifier(node)) return true;
  if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
    const member = ts.isPropertyAccessExpression(node)
      ? node.name.text.toLowerCase()
      : ts.isStringLiteralLike(node.argumentExpression)
        ? node.argumentExpression.text.toLowerCase()
        : "";
    return COLLECTION_MEMBERS.has(member);
  }
  if (ts.isBinaryExpression(node)) {
    return (
      node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
      node.operatorToken.kind === ts.SyntaxKind.BarBarToken
    );
  }
  if (ts.isArrayLiteralExpression(node) || ts.isSpreadElement(node)) return true;
  if (ts.isNewExpression(node)) {
    const callee = node.expression.getText().toLowerCase();
    return callee === "set" || callee === "map" || callee === "weakset";
  }
  if (ts.isCallExpression(node)) {
    const member = ts.isPropertyAccessExpression(node.expression)
      ? node.expression.name.text.toLowerCase()
      : node.expression.getText().toLowerCase();
    return COLLECTION_TRANSFORMS.has(member) || member === "from";
  }
  return false;
}

function tsAggregateKind(expression, provenance, differenceContext = false) {
  let kind = null;
  function visit(node) {
    if (kind || !node) return;
    if (ts.isPropertyAccessExpression(node) && node.name.text === "length") {
      if (tsReferencesProvenance(node.expression, provenance)) {
        kind = "count";
        return;
      }
    }
    if (ts.isElementAccessExpression(node)) {
      const argument = node.argumentExpression;
      if (
        argument && ts.isStringLiteralLike(argument) &&
        argument.text === "length" &&
        tsReferencesProvenance(node.expression, provenance)
      ) {
        kind = "count";
        return;
      }
    }
    if (ts.isCallExpression(node)) {
      const member = ts.isPropertyAccessExpression(node.expression)
        ? node.expression.name.text.toLowerCase()
        : node.expression.getText().toLowerCase();
      if (
        AGGREGATORS.has(member) && tsReferencesProvenance(node, provenance)
      ) {
        kind = member.includes("difference") || member === "subtract"
          ? "difference"
          : "sum";
        return;
      }
      if (
        differenceContext &&
        (member === "filter" || member === "where") &&
        tsReferencesProvenance(node, provenance)
      ) {
        kind = "difference";
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(expression);
  return kind;
}

function tsMarkerIsExplicit(property, provenance) {
  if (!ts.isPropertyAssignment(property)) return false;
  const name = toSnake(tsPropertyName(property.name));
  if (!COMPLETENESS_MARKER_RE.test(name)) return false;
  const expression = property.initializer;
  if (tsReferencesProvenance(expression, provenance)) return true;
  const text = normalizeSnippet(expression.getText()).toLowerCase();
  if (/(?:meta|page_info|pagination).*(?:has_?more|next|complete|total)/i.test(text)) {
    return true;
  }
  if (/^(?:truncated|may_?be_?truncated|partial|is_?partial)$/.test(name)) {
    return expression.kind === ts.SyntaxKind.TrueKeyword;
  }
  if (/^(?:complete|is_?complete)$/.test(name)) {
    return expression.kind === ts.SyntaxKind.FalseKeyword;
  }
  return false;
}

function tsHasExplicitMarker(node, provenance) {
  let current = node.parent;
  while (current) {
    if (ts.isObjectLiteralExpression(current)) {
      return current.properties.some((property) =>
        tsMarkerIsExplicit(property, provenance)
      );
    }
    if (ts.isStatement(current) || isTsFunctionLike(current)) break;
    current = current.parent;
  }
  return false;
}

function tsContainsAbrupt(node) {
  let abrupt = false;
  function visit(current) {
    if (
      ts.isThrowStatement(current) || ts.isReturnStatement(current) ||
      ts.isContinueStatement(current) || ts.isBreakStatement(current)
    ) {
      abrupt = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return abrupt;
}

function tsGuardedBefore(node, provenance) {
  let statement = node;
  while (statement.parent && !ts.isBlock(statement.parent)) statement = statement.parent;
  if (!statement.parent || !ts.isBlock(statement.parent)) return false;
  const siblings = statement.parent.statements;
  for (const sibling of siblings) {
    if (sibling === statement || sibling.pos >= statement.pos) break;
    if (
      ts.isIfStatement(sibling) &&
      tsReferencesProvenance(sibling.expression, provenance) &&
      /\.length\b/.test(sibling.expression.getText()) &&
      tsContainsAbrupt(sibling.thenStatement)
    ) return true;
  }
  return false;
}

function tsClaimName(node, scope) {
  if (ts.isPropertyAssignment(node)) return tsPropertyName(node.name);
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) return node.name.text;
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    if (ts.isIdentifier(node.left)) return node.left.text;
    if (ts.isPropertyAccessExpression(node.left)) return node.left.name.text;
  }
  if (ts.isReturnStatement(node)) return tsScopeName(scope);
  return "";
}

function tsClaimExpression(node) {
  if (ts.isPropertyAssignment(node)) return node.initializer;
  if (ts.isVariableDeclaration(node)) return node.initializer;
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
    return node.right;
  }
  if (ts.isReturnStatement(node)) return node.expression;
  return null;
}

function tsAssignmentName(node) {
  const target = ts.isBinaryExpression(node) ? node.left : node.operand;
  if (ts.isIdentifier(target)) return target.text;
  if (ts.isPropertyAccessExpression(target)) return target.name.text;
  return "";
}

function tsManualAggregateWrites(node, provenance) {
  const writes = [];
  function collectWrites(body, origins) {
    function visit(current) {
      if (ts.isBinaryExpression(current)) {
        const operator = current.operatorToken.kind;
        if (
          operator === ts.SyntaxKind.PlusEqualsToken ||
          operator === ts.SyntaxKind.MinusEqualsToken
        ) {
          const name = tsAssignmentName(current);
          if (isCompleteClaim(name)) {
            writes.push({
              node: current,
              name,
              kind: operator === ts.SyntaxKind.MinusEqualsToken
                ? "difference"
                : "sum",
              origins,
            });
          }
        }
      } else if (
        ts.isPrefixUnaryExpression(current) ||
        ts.isPostfixUnaryExpression(current)
      ) {
        if (
          current.operator === ts.SyntaxKind.PlusPlusToken ||
          current.operator === ts.SyntaxKind.MinusMinusToken
        ) {
          const name = tsAssignmentName(current);
          if (isCompleteClaim(name)) {
            writes.push({ node: current, name, kind: "count", origins });
          }
        }
      }
      ts.forEachChild(current, visit);
    }
    visit(body);
  }

  walkTsScope(node, (current) => {
    if (ts.isForOfStatement(current) && tsReferencesProvenance(current.expression, provenance)) {
      collectWrites(current.statement, tsOriginsFor(current.expression, provenance));
      return;
    }
    if (
      ts.isCallExpression(current) &&
      ts.isPropertyAccessExpression(current.expression) &&
      current.expression.name.text.toLowerCase() === "foreach" &&
      tsReferencesProvenance(current.expression.expression, provenance)
    ) {
      const origins = tsOriginsFor(current.expression.expression, provenance);
      for (const argument of current.arguments) collectWrites(argument, origins);
    }
  });
  return writes;
}

function tsOriginIsExhaustedPager(origin, useNode, provenance) {
  const originNames = new Set();
  for (const [name, origins] of provenance) {
    if (origins.some((candidate) => candidate.node === origin.node)) originNames.add(name);
  }
  if (!originNames.size) return false;
  let current = origin.node.parent;
  while (current) {
    const isConditionlessFor = ts.isForStatement(current) &&
      (!current.condition || current.condition.kind === ts.SyntaxKind.TrueKeyword);
    const isTrueWhile = (ts.isWhileStatement(current) || ts.isDoStatement(current)) &&
      current.expression.kind === ts.SyntaxKind.TrueKeyword;
    if ((isConditionlessFor || isTrueWhile) &&
      useNode.pos >= current.pos && useNode.end <= current.end) {
      let shortBreak = false;
      let progression = ts.isForStatement(current) && Boolean(current.incrementor);
      function inspect(node) {
        if (ts.isIfStatement(node)) {
          const identifiers = tsExpressionIdentifiers(node.expression);
          const referencesPage = [...originNames].some((name) => identifiers.has(name));
          if (
            referencesPage && /\.length\b/.test(node.expression.getText()) &&
            tsContainsAbrupt(node.thenStatement) &&
            (() => {
              let hasBreak = false;
              function findBreak(child) {
                if (ts.isBreakStatement(child)) hasBreak = true;
                else ts.forEachChild(child, findBreak);
              }
              findBreak(node.thenStatement);
              return hasBreak;
            })()
          ) shortBreak = true;
        }
        if (ts.isBinaryExpression(node) &&
          [
            ts.SyntaxKind.EqualsToken,
            ts.SyntaxKind.PlusEqualsToken,
            ts.SyntaxKind.MinusEqualsToken,
          ].includes(node.operatorToken.kind)) {
          const name = tsAssignmentName(node);
          if (/^(?:cursor|after|offset|from|page|next)/i.test(name)) progression = true;
        }
        ts.forEachChild(node, inspect);
      }
      inspect(current.statement);
      if (shortBreak && progression) return true;
    }
    current = current.parent;
  }
  return false;
}

function scanTypeScriptSource(source, relativePath, surface) {
  const kind = relativePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(
    relativePath,
    source,
    ts.ScriptTarget.Latest,
    true,
    kind,
  );
  const findings = [];
  let capSites = 0;

  for (const scope of collectTsScopes(sourceFile)) {
    const provenance = new Map();
    const declarations = [];
    const assignments = [];
    walkTsScope(scope, (node) => {
      if (ts.isVariableDeclaration(node) && node.initializer) declarations.push(node);
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      ) assignments.push(node);
    });

    for (const declaration of declarations) {
      const evidence = tsCapEvidence(declaration.initializer, sourceFile);
      if (!evidence) continue;
      capSites += 1;
      const origin = { ...evidence, sourceFile };
      for (const name of tsCapBindingNames(
        declaration.name,
        evidence,
        declaration.initializer,
      )) {
        provenance.set(name, [origin]);
      }
    }
    for (const assignment of assignments) {
      const evidence = tsCapEvidence(assignment.right, sourceFile);
      if (!evidence) continue;
      if (ts.isIdentifier(assignment.left)) {
        capSites += 1;
        provenance.set(assignment.left.text, [{ ...evidence, sourceFile }]);
      }
    }

    for (let pass = 0; pass < 5; pass += 1) {
      let changed = false;
      for (const declaration of declarations) {
        if (!ts.isIdentifier(declaration.name) || provenance.has(declaration.name.text)) {
          continue;
        }
        if (tsIsCollectionAlias(declaration.initializer, provenance)) {
          const origins = tsOriginsFor(declaration.initializer, provenance);
          if (origins.length) {
            provenance.set(declaration.name.text, origins);
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    if (provenance.size === 0) continue;

    for (const write of tsManualAggregateWrites(scope, provenance)) {
      if (
        !write.origins.length ||
        tsGuardedBefore(write.node, provenance) ||
        write.origins.some((origin) =>
          tsOriginIsExhaustedPager(origin, write.node, provenance)
        )
      ) continue;
      const origin = write.origins[0];
      const line = sourceFile.getLineAndCharacterOfPosition(write.node.getStart()).line + 1;
      const capLine = sourceFile.getLineAndCharacterOfPosition(origin.node.getStart()).line + 1;
      const claimText = normalizeSnippet(write.node.getText(sourceFile));
      const capText = normalizeSnippet(origin.node.getText(sourceFile));
      findings.push({
        surface,
        path: relativePath,
        line,
        capLine,
        capKind: origin.kind,
        kind: write.kind,
        claim: toSnake(write.name),
        fingerprint: `${relativePath}|${write.kind}|${toSnake(write.name)}|${shortHash(`${capText}=>${claimText}`)}`,
      });
    }

    walkTsScope(scope, (node) => {
      const expression = tsClaimExpression(node);
      if (!expression) return;
      const name = tsClaimName(node, scope);
      if (!isCompleteClaim(name)) return;
      const aggregateKind = tsAggregateKind(
        expression,
        provenance,
        isDifferenceClaim(name),
      );
      if (!aggregateKind) return;
      if (tsHasExplicitMarker(node, provenance) || tsGuardedBefore(node, provenance)) {
        return;
      }
      const origins = tsOriginsFor(expression, provenance);
      if (!origins.length) return;
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const origin = origins[0];
      const capLine = sourceFile.getLineAndCharacterOfPosition(origin.node.getStart()).line + 1;
      const claimText = normalizeSnippet(node.getText(sourceFile));
      const capText = normalizeSnippet(origin.node.getText(sourceFile));
      findings.push({
        surface,
        path: relativePath,
        line,
        capLine,
        capKind: origin.kind,
        kind: aggregateKind,
        claim: toSnake(name) || "return",
        fingerprint: `${relativePath}|${aggregateKind}|${toSnake(name)}|${shortHash(`${capText}=>${claimText}`)}`,
      });
    });
  }

  return { findings: dedupeFindings(findings), capSites };
}

function tokenizeDart(source) {
  const tokens = [];
  let index = 0;
  let line = 1;
  const push = (type, value, start, tokenLine) =>
    tokens.push({ type, value, start, end: index, line: tokenLine });
  while (index < source.length) {
    const char = source[index];
    if (/\s/.test(char)) {
      if (char === "\n") line += 1;
      index += 1;
      continue;
    }
    if (char === "/" && source[index + 1] === "/") {
      index += 2;
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (char === "/" && source[index + 1] === "*") {
      index += 2;
      let depth = 1;
      while (index < source.length && depth > 0) {
        if (source[index] === "\n") line += 1;
        if (source[index] === "/" && source[index + 1] === "*") {
          depth += 1;
          index += 2;
        } else if (source[index] === "*" && source[index + 1] === "/") {
          depth -= 1;
          index += 2;
        } else index += 1;
      }
      continue;
    }
    const tokenLine = line;
    const start = index;
    const rawPrefix = (char === "r" || char === "R") && /['\"]/.test(source[index + 1]);
    if (/['\"]/.test(char) || rawPrefix) {
      if (rawPrefix) index += 1;
      const quote = source[index];
      const triple = source.slice(index, index + 3) === quote.repeat(3);
      index += triple ? 3 : 1;
      const contentStart = index;
      while (index < source.length) {
        if (source[index] === "\n") line += 1;
        if (!rawPrefix && source[index] === "\\") {
          index += 2;
          continue;
        }
        if (
          (triple && source.slice(index, index + 3) === quote.repeat(3)) ||
          (!triple && source[index] === quote)
        ) break;
        index += 1;
      }
      const value = source.slice(contentStart, index);
      index += triple ? 3 : 1;
      push("string", value, start, tokenLine);
      continue;
    }
    if (/[A-Za-z_$]/.test(char)) {
      index += 1;
      while (index < source.length && /[A-Za-z0-9_$]/.test(source[index])) index += 1;
      push("identifier", source.slice(start, index), start, tokenLine);
      continue;
    }
    if (/\d/.test(char)) {
      index += 1;
      while (index < source.length && /[\d_.]/.test(source[index])) index += 1;
      push("number", source.slice(start, index), start, tokenLine);
      continue;
    }
    const operator = ["===", "!==", "=>", "??", "?.", ">=", "<=", "==", "!=", "&&", "||", "++", "--"]
      .find((candidate) => source.startsWith(candidate, index));
    index += operator?.length ?? 1;
    push("punctuation", operator ?? char, start, tokenLine);
  }
  return tokens;
}

function dartPairs(tokens, open, close) {
  const stack = [];
  const pairs = new Map();
  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index].value === open) stack.push(index);
    else if (tokens[index].value === close && stack.length) {
      const start = stack.pop();
      pairs.set(start, index);
      pairs.set(index, start);
    }
  }
  return pairs;
}

function dartStatements(tokens) {
  const statements = [];
  let start = 0;
  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index].value === ";") {
      statements.push({ start, end: index });
      start = index + 1;
    }
  }
  if (start < tokens.length) statements.push({ start, end: tokens.length - 1 });
  return statements.filter((range) => range.end >= range.start);
}

function dartTokenName(token) {
  return token?.type === "identifier" || token?.type === "string"
    ? token.value
    : "";
}

function dartCapEvidence(tokens, range) {
  const values = tokens.slice(range.start, range.end + 1).map((token) => token.value);
  const text = values.join(" ").toLowerCase();
  if (COMPLETE_CALL_RE.test(text)) return null;
  for (let offset = 0; offset < values.length - 2; offset += 1) {
    if (values[offset] === "." || values[offset] === "?.") {
      const member = String(values[offset + 1]).toLowerCase();
      if (CAP_MEMBERS.has(member) && values[offset + 2] === "(") {
        return { kind: member, token: range.start + offset + 1 };
      }
      if (member === "take" && values[offset + 2] === "(" && SERVER_CALL_RE.test(text)) {
        return { kind: "take", token: range.start + offset + 1 };
      }
    }
  }
  if (!SERVER_CALL_RE.test(text)) return null;
  for (let offset = 0; offset < values.length - 1; offset += 1) {
    const normalized = toSnake(dartTokenName(tokens[range.start + offset]));
    if (
      (CAP_KEYS.has(normalized) || CAP_KEYS.has(normalized.replaceAll("_", ""))) &&
      values[offset + 1] === ":"
    ) return { kind: normalized, token: range.start + offset };
  }
  return null;
}

function dartAssignment(tokens, range) {
  let equals = -1;
  for (let index = range.start; index <= range.end; index += 1) {
    const value = tokens[index].value;
    // A semicolon-delimited first statement also contains its function's
    // opening brace. Requiring depth zero would therefore miss the first
    // declaration in every Dart function. The tokenizer already distinguishes
    // assignment from ==, => and named-argument ':', so the first '=' is safe.
    if (value === "=") equals = index;
  }
  if (equals < 0) return null;
  for (let index = equals - 1; index >= range.start; index -= 1) {
    if (tokens[index].type === "identifier") {
      return { name: tokens[index].value, equals, rhs: { start: equals + 1, end: range.end } };
    }
  }
  return null;
}

function dartEnclosingScope(tokenIndex, bracePairs) {
  let best = { start: 0, end: Number.MAX_SAFE_INTEGER };
  for (const [start, end] of bracePairs) {
    if (start > end) continue;
    if (start < tokenIndex && tokenIndex < end && end - start < best.end - best.start) {
      best = { start, end };
    }
  }
  return best;
}

function dartVisibleOrigins(name, tokenIndex, provenance) {
  const entries = provenance.get(name) ?? [];
  return entries.filter((entry) =>
    entry.declaredAt < tokenIndex && entry.scope.start < tokenIndex && tokenIndex < entry.scope.end
  );
}

function dartReferencedOrigins(tokens, range, provenance) {
  const origins = new Map();
  for (let index = range.start; index <= range.end; index += 1) {
    if (tokens[index]?.type !== "identifier") continue;
    for (const entry of dartVisibleOrigins(tokens[index].value, index, provenance)) {
      origins.set(`${entry.kind}:${entry.token}`, entry);
    }
  }
  return [...origins.values()];
}

function dartAliasShape(tokens, range) {
  const values = tokens.slice(range.start, range.end + 1).map((token) => token.value.toLowerCase());
  if (values.length === 1) return true;
  if (values.includes("??") || values.includes("||")) return true;
  if (values.includes("as") && values.includes("list")) return true;
  for (let index = 0; index < values.length - 1; index += 1) {
    if ((values[index] === "." || values[index] === "?.") &&
      (COLLECTION_MEMBERS.has(values[index + 1]) || COLLECTION_TRANSFORMS.has(values[index + 1]))) {
      return true;
    }
  }
  return values.includes("set") || values.includes("list");
}

function dartAggregateKind(tokens, range, provenance, differenceContext) {
  const values = tokens.slice(range.start, range.end + 1).map((token) => token.value.toLowerCase());
  const origins = dartReferencedOrigins(tokens, range, provenance);
  if (!origins.length) return null;
  for (let index = 0; index < values.length - 1; index += 1) {
    if ((values[index] === "." || values[index] === "?.") && values[index + 1] === "length") {
      return "count";
    }
    if ((values[index] === "." || values[index] === "?.") && AGGREGATORS.has(values[index + 1])) {
      return values[index + 1].includes("difference") ? "difference" : "sum";
    }
  }
  if (differenceContext) return "difference";
  return null;
}

function dartExplicitMarker(tokens, range, provenance) {
  const origins = dartReferencedOrigins(tokens, range, provenance);
  if (!origins.length) return false;
  for (let index = range.start; index < range.end; index += 1) {
    const name = toSnake(dartTokenName(tokens[index]));
    if (!COMPLETENESS_MARKER_RE.test(name) || tokens[index + 1]?.value !== ":") continue;
    const tailEnd = Math.min(range.end, index + 18);
    const tail = tokens.slice(index + 2, tailEnd + 1);
    const hasOrigin = tail.some((token, offset) =>
      token.type === "identifier" &&
      dartVisibleOrigins(token.value, index + 2 + offset, provenance).length > 0
    );
    if (hasOrigin) return true;
    const tailText = tail.map((token) => token.value).join(" ").toLowerCase();
    if (/(?:meta|pagination|page_info).*(?:hasmore|has_more|next|complete|total)/.test(tailText)) {
      return true;
    }
    if (/^(?:truncated|may_be_truncated|partial|is_partial)$/.test(name) && tail[0]?.value === "true") {
      return true;
    }
    if (/^(?:complete|is_complete)$/.test(name) && tail[0]?.value === "false") {
      return true;
    }
  }
  return false;
}

function dartGuardedBefore(tokens, claimRange, provenance) {
  const start = Math.max(0, claimRange.start - 120);
  const prefix = { start, end: claimRange.start - 1 };
  if (!dartReferencedOrigins(tokens, prefix, provenance).length) return false;
  const values = tokens.slice(start, claimRange.start).map((token) => token.value.toLowerCase());
  for (let index = 0; index < values.length; index += 1) {
    if (values[index] !== "if") continue;
    const tail = values.slice(index).join(" ");
    if (/\. length.*(?:throw|return)/.test(tail)) return true;
  }
  return false;
}

function dartClaim(tokens, range) {
  const assignment = dartAssignment(tokens, range);
  if (assignment && isCompleteClaim(assignment.name)) {
    return { name: assignment.name, expression: assignment.rhs, token: assignment.equals };
  }
  for (let index = range.start; index < range.end; index += 1) {
    const name = dartTokenName(tokens[index]);
    if (isCompleteClaim(name) && tokens[index + 1]?.value === ":") {
      let end = range.end;
      let depth = 0;
      for (let cursor = index + 2; cursor <= range.end; cursor += 1) {
        const value = tokens[cursor].value;
        if (["(", "[", "{"].includes(value)) depth += 1;
        else if ([")", "]", "}"].includes(value)) {
          if (depth === 0) {
            end = cursor - 1;
            break;
          }
          depth -= 1;
        } else if (value === "," && depth === 0) {
          end = cursor - 1;
          break;
        }
      }
      return { name, expression: { start: index + 2, end }, token: index };
    }
  }
  return null;
}

function scanDartSource(source, relativePath, surface) {
  const tokens = tokenizeDart(source);
  const braces = dartPairs(tokens, "{", "}");
  const statements = dartStatements(tokens);
  const provenance = new Map();
  const findings = [];
  let capSites = 0;

  for (const statement of statements) {
    const assignment = dartAssignment(tokens, statement);
    if (!assignment) continue;
    const evidence = dartCapEvidence(tokens, assignment.rhs);
    if (evidence) {
      capSites += 1;
      provenance.set(assignment.name, [{
        ...evidence,
        declaredAt: assignment.equals,
        scope: dartEnclosingScope(assignment.equals, braces),
      }]);
      continue;
    }
    const origins = dartReferencedOrigins(tokens, assignment.rhs, provenance);
    if (origins.length && dartAliasShape(tokens, assignment.rhs)) {
      provenance.set(assignment.name, origins.map((origin) => ({
        ...origin,
        declaredAt: assignment.equals,
        scope: dartEnclosingScope(assignment.equals, braces),
      })));
    }
  }

  for (const statement of statements) {
    const claim = dartClaim(tokens, statement);
    if (!claim) continue;
    const expressionOrigins = dartReferencedOrigins(
      tokens,
      claim.expression,
      provenance,
    );
    const statementOrigins = dartReferencedOrigins(tokens, statement, provenance);
    const manualOperator = tokens[claim.token - 1]?.value;
    const statementValues = tokens.slice(statement.start, statement.end + 1)
      .map((token) => token.value.toLowerCase());
    const manualKind =
      (manualOperator === "+" || manualOperator === "-") &&
        statementOrigins.length > 0 &&
        (statementValues.includes("for") || statementValues.includes("foreach"))
        ? manualOperator === "-" ? "difference" : "sum"
        : null;
    const aggregateKind = dartAggregateKind(
      tokens,
      claim.expression,
      provenance,
      isDifferenceClaim(claim.name),
    ) ?? manualKind;
    if (!aggregateKind) continue;
    if (
      dartExplicitMarker(tokens, statement, provenance) ||
      dartGuardedBefore(tokens, statement, provenance)
    ) continue;
    const origins = expressionOrigins.length ? expressionOrigins : statementOrigins;
    if (!origins.length) continue;
    const origin = origins[0];
    const claimText = tokens.slice(statement.start, statement.end + 1)
      .map((token) => token.value).join(" ");
    const capText = tokens.slice(Math.max(0, origin.token - 8), origin.token + 12)
      .map((token) => token.value).join(" ");
    findings.push({
      surface,
      path: relativePath,
      line: tokens[claim.token].line,
      capLine: tokens[origin.token].line,
      capKind: origin.kind,
      kind: aggregateKind,
      claim: toSnake(claim.name),
      fingerprint: `${relativePath}|${aggregateKind}|${toSnake(claim.name)}|${shortHash(`${capText}=>${claimText}`)}`,
    });
  }
  return { findings: dedupeFindings(findings), capSites };
}

function dedupeFindings(findings) {
  const seen = new Set();
  return findings.filter((finding) => {
    const key = `${finding.line}:${finding.capLine}:${finding.fingerprint}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function scanRepository() {
  const results = {};
  const allFindings = [];
  for (const [surface, config] of Object.entries(SURFACES)) {
    const absoluteRoot = path.join(ROOT, config.root);
    const files = walkFiles(absoluteRoot, config.extensions).sort();
    let bytes = 0;
    let capSites = 0;
    const findings = [];
    for (const file of files) {
      bytes += statSync(file).size;
      const source = readFileSync(file, "utf8");
      const relative = path.relative(ROOT, file).replaceAll(path.sep, "/");
      const result = config.language === "dart"
        ? scanDartSource(source, relative, surface)
        : scanTypeScriptSource(source, relative, surface);
      capSites += result.capSites;
      findings.push(...result.findings);
    }
    results[surface] = { files: files.length, bytes, capSites, findings };
    allFindings.push(...findings);
  }
  return { surfaces: results, findings: allFindings };
}

function assertCorpus(scan) {
  const failures = [];
  for (const [surface, config] of Object.entries(SURFACES)) {
    const actual = scan.surfaces[surface];
    if (actual.files < config.minimumFiles) {
      failures.push(`${surface}: ${actual.files} files < floor ${config.minimumFiles}`);
    }
    if (actual.capSites < config.minimumCapSites) {
      failures.push(`${surface}: ${actual.capSites} cap sites < floor ${config.minimumCapSites}`);
    }
  }
  return failures;
}

function baselineDocument(scan) {
  const findings = {};
  for (const surface of Object.keys(SURFACES)) {
    findings[surface] = scan.surfaces[surface].findings
      .map((finding) => finding.fingerprint).sort();
  }
  return {
    schema_version: 1,
    invariant: "INV-TRUTH-004",
    policy: "exact-fingerprint non-growth ratchet",
    findings,
  };
}

function multiset(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

function compareBaseline(scan, baseline) {
  const newFindings = [];
  const resolved = [];
  for (const surface of Object.keys(SURFACES)) {
    const expected = multiset(baseline.findings?.[surface] ?? []);
    const currentFindings = scan.surfaces[surface].findings;
    const current = multiset(currentFindings.map((finding) => finding.fingerprint));
    const byFingerprint = new Map(
      currentFindings.map((finding) => [finding.fingerprint, finding]),
    );
    for (const [fingerprint, count] of current) {
      const extra = count - (expected.get(fingerprint) ?? 0);
      for (let index = 0; index < extra; index += 1) {
        newFindings.push(byFingerprint.get(fingerprint));
      }
    }
    for (const [fingerprint, count] of expected) {
      const missing = count - (current.get(fingerprint) ?? 0);
      for (let index = 0; index < missing; index += 1) {
        resolved.push({ surface, fingerprint });
      }
    }
  }
  return { newFindings, resolved };
}

function fixtureScan(language, source, name = "fixture") {
  const pathName = language === "dart" ? `${name}.dart` : `${name}.ts`;
  return language === "dart"
    ? scanDartSource(source, pathName, language).findings
    : scanTypeScriptSource(source, pathName, language).findings;
}

function runSelftest() {
  const cases = [
    {
      name: "R124 Supabase limit then total length fails",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const { data: rows } = await supabase.from("events").select("id").limit(500);
          return { total: rows.length };
        }
      `,
    },
    {
      name: "Prisma take then sum fails",
      language: "typescript",
      expected: 1,
      source: `
        async function revenue(prisma: any) {
          const rows = await prisma.invoice.findMany({ take: 500 });
          const totalAmount = rows.reduce((sum, row) => sum + row.amount, 0);
          return totalAmount;
        }
      `,
    },
    {
      name: "manual loop sum over capped rows fails",
      language: "typescript",
      expected: 1,
      source: `
        async function revenue(prisma: any) {
          const rows = await prisma.invoice.findMany({ take: 500 });
          let totalAmount = 0;
          for (const row of rows) totalAmount += row.amount;
          return totalAmount;
        }
      `,
    },
    {
      name: "derived set difference fails",
      language: "typescript",
      expected: 1,
      source: `
        async function reconcile(prisma: any, expected: string[]) {
          const rows = await prisma.user.findMany({ take: 500 });
          const ids = new Set(rows.map((row) => row.id));
          const missing = expected.filter((id) => !ids.has(id));
          return missing;
        }
      `,
    },
    {
      name: "API page-size then total fails",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const response = await api.get("/students", { params: { pageSize: 100 } });
          const rows = response.data.items ?? [];
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "PostgREST range then total fails",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const { data: rows } = await supabase.from("events").select("id").range(0, 499);
          const total = rows.length;
          return total;
        }
      `,
    },
    {
      name: "explicit truncation metadata passes",
      language: "typescript",
      expected: 0,
      source: `
        async function load(supabase: any) {
          const { data: rows } = await supabase.from("events").select("id").limit(500);
          return { total: rows.length, truncated: rows.length === 500 };
        }
      `,
    },
    {
      name: "lying false metadata does not suppress",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const { data: rows } = await supabase.from("events").select("id").limit(500);
          return { total: rows.length, hasMore: false };
        }
      `,
    },
    {
      name: "cap-size rejection proves completeness",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          return { total: rows.length };
        }
      `,
    },
    {
      name: "exhaustive pager accumulator passes",
      language: "typescript",
      expected: 0,
      source: `
        async function load(supabase: any) {
          const allRows: any[] = [];
          for (let from = 0;; from += 500) {
            const { data: page } = await supabase.from("events").select("id").range(from, from + 499);
            allRows.push(...page);
            if (page.length < 500) break;
          }
          return { total: allRows.length };
        }
      `,
    },
    {
      name: "manual aggregation across exhausted pages passes",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          let matchedCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.payment.findMany({
              take: 500,
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) if (row.matched) matchedCount++;
            cursor = page[page.length - 1]?.id;
            if (page.length < 500) break;
          }
          return matchedCount;
        }
      `,
    },
    {
      name: "complete pager helper hides its internal page cap",
      language: "typescript",
      expected: 0,
      source: `
        async function load(supabase: any) {
          const rows = await fetchAllRows(() =>
            supabase.from("events").select("id").limit(500));
          return { total: rows.length };
        }
      `,
    },
    {
      name: "input-cardinality take is completeness-aware",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any, ids: string[]) {
          const rows = await prisma.event.findMany({
            where: { id: { in: ids } },
            take: ids.length,
          });
          const missing = ids.filter((id) => !rows.some((row) => row.id === id));
          return missing;
        }
      `,
    },
    {
      name: "tuple binding does not taint uncapped aggregate sibling",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const [page, groups] = await prisma.$transaction(async (tx: any) =>
            Promise.all([
              tx.events.findMany({ take: 100 }),
              tx.events.groupBy({ by: ["category"], _count: { _all: true } }),
            ]));
          return {
            page,
            total: groups.reduce((sum: number, row: any) => sum + row._count._all, 0),
          };
        }
      `,
    },
    {
      name: "page-local count is not totality",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          return { pageCount: rows.length, hasMore: rows.length === 100 };
        }
      `,
    },
    {
      name: "authoritative server total passes",
      language: "typescript",
      expected: 0,
      source: `
        async function load(api: any) {
          const response = await api.get("/students", { params: { pageSize: 100 } });
          return { total: response.data.meta.total, rows: response.data.items };
        }
      `,
    },
    {
      name: "comments and strings are not cap sites",
      language: "typescript",
      expected: 0,
      source: `
        const example = ".limit(500); return { total: rows.length }";
        // const rows = await prisma.x.findMany({ take: 500 });
        export const total = 0;
      `,
    },
    {
      name: "Dart API limit then total fails",
      language: "dart",
      expected: 1,
      source: `
        Future<Map<String, dynamic>> load(ApiClient api) async {
          final response = await api.get('/events', queryParameters: {'limit': 500});
          final rows = response.data as List;
          return {'total': rows.length};
        }
      `,
    },
    {
      name: "Dart default parameter does not hide first capped declaration",
      language: "dart",
      expected: 1,
      source: `
        Future<Map<String, dynamic>> load(ApiClient api, {int pageSize = 500}) async {
          final response = await api.get('/events', queryParameters: {'limit': pageSize});
          final rows = response.data as List;
          return {'total': rows.length};
        }
      `,
    },
    {
      name: "Dart manual loop sum over capped rows fails",
      language: "dart",
      expected: 1,
      source: `
        Future<num> load(ApiClient api) async {
          final response = await api.get('/events', queryParameters: {'limit': 500});
          final rows = response.data as List;
          num totalAmount = 0;
          for (final row in rows) { totalAmount += row.amount; }
          return totalAmount;
        }
      `,
    },
    {
      name: "Dart explicit mayBeTruncated passes",
      language: "dart",
      expected: 0,
      source: `
        Future<Map<String, dynamic>> load(ApiClient api) async {
          final response = await api.get('/events', queryParameters: {'limit': 500});
          final rows = response.data as List;
          return {'total': rows.length, 'mayBeTruncated': rows.length >= 500};
        }
      `,
    },
    {
      name: "Dart lying false metadata does not suppress",
      language: "dart",
      expected: 1,
      source: `
        Future<Map<String, dynamic>> load(ApiClient api) async {
          final response = await api.get('/events', queryParameters: {'limit': 500});
          final rows = response.data as List;
          return {'total': rows.length, 'hasMore': false};
        }
      `,
    },
    {
      name: "Dart cap-size rejection passes",
      language: "dart",
      expected: 0,
      source: `
        Future<Map<String, dynamic>> load(ApiClient api) async {
          final response = await api.get('/events', queryParameters: {'limit': 501});
          final rows = response.data as List;
          if (rows.length >= 501) { throw StateError('truncated'); }
          return {'total': rows.length};
        }
      `,
    },
    {
      name: "Dart exhaustive pager accumulator passes",
      language: "dart",
      expected: 0,
      source: `
        Future<Map<String, dynamic>> load(ApiClient api) async {
          final allRows = <dynamic>[];
          for (var page = 1;; page++) {
            final response = await api.get('/events', queryParameters: {'page': page, 'pageSize': 100});
            final batch = response.data as List;
            allRows.addAll(batch);
            if (batch.length < 100) break;
          }
          return {'total': allRows.length};
        }
      `,
    },
    {
      name: "Dart comments and strings are not cap sites",
      language: "dart",
      expected: 0,
      source: `
        const example = ".limit(500) then {'total': rows.length}";
        // final rows = await api.get('/x', queryParameters: {'limit': 500});
        const total = 0;
      `,
    },
  ];
  const failures = [];
  for (const testCase of cases) {
    const actual = fixtureScan(testCase.language, testCase.source, testCase.name);
    if (actual.length !== testCase.expected) {
      failures.push(`${testCase.name}: expected ${testCase.expected}, got ${actual.length}`);
    }
  }
  const syntheticBaseline = {
    findings: { backend: [], portal: [], flutter: [], edge: [] },
  };
  const trigger = scanTypeScriptSource(
    `async function x(db:any){const rows=await db.x.findMany({take:500});return {total:rows.length}}`,
    "backend/src/r124-trigger.ts",
    "backend",
  ).findings;
  const syntheticScan = {
    surfaces: {
      backend: { findings: trigger },
      portal: { findings: [] },
      flutter: { findings: [] },
      edge: { findings: [] },
    },
  };
  if (compareBaseline(syntheticScan, syntheticBaseline).newFindings.length !== 1) {
    failures.push("ratchet did not reject one new R124 trigger");
  }
  if (failures.length) {
    console.error("capped-result completeness selftest: FAIL");
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log(`capped-result completeness selftest: PASS (${cases.length + 1} assertions)`);
}

function printScanSummary(scan) {
  for (const surface of Object.keys(SURFACES)) {
    const result = scan.surfaces[surface];
    console.log(
      `${surface}: files=${result.files}, bytes=${result.bytes}, cap-sites=${result.capSites}, findings=${result.findings.length}`,
    );
  }
}

function main() {
  if (process.argv.includes("--selftest")) {
    runSelftest();
    return;
  }
  const scan = scanRepository();
  printScanSummary(scan);
  const corpusFailures = assertCorpus(scan);
  if (corpusFailures.length) {
    console.error("capped-result completeness corpus floor: FAIL");
    for (const failure of corpusFailures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  if (process.argv.includes("--print-baseline")) {
    console.log(JSON.stringify(baselineDocument(scan), null, 2));
    return;
  }
  if (!existsSync(BASELINE_PATH)) {
    console.error(`missing dedicated baseline: ${path.relative(ROOT, BASELINE_PATH)}`);
    process.exit(1);
  }
  const baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8"));
  if (baseline.schema_version !== 1 || baseline.invariant !== "INV-TRUTH-004") {
    console.error("capped-result completeness baseline has an unsupported schema");
    process.exit(1);
  }
  const comparison = compareBaseline(scan, baseline);
  if (comparison.newFindings.length) {
    console.error(
      `capped-result completeness ratchet: FAIL (${comparison.newFindings.length} new finding(s))`,
    );
    for (const finding of comparison.newFindings) {
      console.error(
        `  ${finding.path}:${finding.line} ${finding.kind} claim '${finding.claim}' consumes ${finding.capKind} cap from line ${finding.capLine}`,
      );
      console.error(`    fingerprint: ${finding.fingerprint}`);
    }
    process.exit(1);
  }
  console.log(
    `capped-result completeness ratchet: PASS (${scan.findings.length} frozen finding(s), ${comparison.resolved.length} resolved fingerprint(s))`,
  );
  if (comparison.resolved.length) {
    console.log("baseline can be tightened with --print-baseline after review");
  }
}

main();
