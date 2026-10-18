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
  "concat",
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

function tsResolvedPropertyName(node) {
  if (!node) return "";
  const direct = tsPropertyName(node);
  if (direct || !ts.isComputedPropertyName(node)) return direct;
  return tsStaticString(node.expression) ?? "";
}

function tsCallMemberName(expression) {
  if (ts.isPropertyAccessExpression(expression)) {
    return expression.name.text.toLowerCase();
  }
  if (
    ts.isElementAccessExpression(expression) &&
    expression.argumentExpression
  ) {
    return (tsStaticString(expression.argumentExpression) ?? "").toLowerCase();
  }
  return "";
}

function tsConstObjectExpression(expression, seen = new Set()) {
  if (!expression) return null;
  const node = unwrapTs(expression);
  if (ts.isObjectLiteralExpression(node)) {
    return { node, indirect: seen.size > 0 };
  }
  if (!ts.isIdentifier(node) || seen.has(node.text)) return null;
  const initializer = tsLexicalConstInitializer(node);
  if (!initializer || initializer.getStart() >= node.getStart()) return null;
  const nextSeen = new Set(seen);
  nextSeen.add(node.text);
  const resolved = tsConstObjectExpression(initializer, nextSeen);
  return resolved ? { node: resolved.node, indirect: true } : null;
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
    const name = toSnake(tsResolvedPropertyName(node.name));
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

function tsIsCapName(name) {
  return CAP_KEYS.has(name.replaceAll("_", "")) || CAP_KEYS.has(name);
}

function tsSpreadMayOverride(expression, name) {
  const node = unwrapTs(expression);
  if (ts.isConditionalExpression(node)) {
    return tsSpreadMayOverride(node.whenTrue, name) ||
      tsSpreadMayOverride(node.whenFalse, name);
  }
  const resolved = tsConstObjectExpression(node);
  if (!resolved || resolved.indirect) return true;
  return resolved.node.properties.some((property) => {
    if (ts.isSpreadAssignment(property)) {
      return tsSpreadMayOverride(property.expression, name);
    }
    const propertyName = tsResolvedPropertyName(property.name);
    return !propertyName || toSnake(propertyName) === name;
  });
}

function tsSuffixMayOverride(properties, index, name) {
  return properties.slice(index + 1).some((property) => {
    if (ts.isSpreadAssignment(property)) {
      return tsSpreadMayOverride(property.expression, name);
    }
    const resolvedName = tsResolvedPropertyName(property.name);
    if (ts.isComputedPropertyName(property.name) && !resolvedName) {
      return true;
    }
    return toSnake(resolvedName) === name;
  });
}

function findTsObjectCapProperty(options) {
  if (!ts.isObjectLiteralExpression(options)) return null;
  const candidates = [];
  options.properties.forEach((property, index) => {
    if (!ts.isPropertyAssignment(property) &&
      !ts.isShorthandPropertyAssignment(property)) return;
    const name = toSnake(tsResolvedPropertyName(property.name));
    if (tsIsCapName(name)) candidates.push({ name, node: property, index });
  });
  if (!candidates.length) {
    for (const property of options.properties) {
      if (!ts.isSpreadAssignment(property)) continue;
      const resolved = tsConstObjectExpression(property.expression);
      const indirect = findTsCapProperty(
        resolved?.node ?? unwrapTs(property.expression),
      );
      if (indirect) return { ...indirect, associationSafe: false };
    }
    return null;
  }
  const candidate = candidates[0];
  return {
    name: candidate.name,
    node: candidate.node,
    associationSafe: candidates.length === 1 &&
      !tsSuffixMayOverride(options.properties, candidate.index, candidate.name),
  };
}

function findTsTopLevelCapProperty(call) {
  const options = tsConstObjectExpression(call.arguments[0]);
  if (!options) return null;
  const property = findTsObjectCapProperty(options.node);
  return property
    ? {
        ...property,
        associationSafe: property.associationSafe && !options.indirect,
        requestOptions: options.node,
        capOptions: options.node,
      }
    : null;
}

const REQUEST_CAP_CONTAINERS = new Set([
  "page",
  "pagination",
  "params",
  "query",
  "query_parameters",
  "query_params",
  "search_params",
]);

function findTsRequestCapProperty(call) {
  const candidates = [];
  for (const [argumentIndex, argument] of call.arguments.entries()) {
    const resolvedOptions = tsConstObjectExpression(argument);
    if (!resolvedOptions) continue;
    const options = resolvedOptions.node;
    const direct = findTsObjectCapProperty(options);
    if (direct) {
      candidates.push({
        ...direct,
        associationSafe: direct.associationSafe && !resolvedOptions.indirect,
        argumentIndex,
        requestOptions: options,
        capOptions: options,
      });
    }
    options.properties.forEach((property, index) => {
      if (
        !ts.isPropertyAssignment(property) &&
        !ts.isShorthandPropertyAssignment(property)
      ) return;
      const containerName = toSnake(tsResolvedPropertyName(property.name));
      if (!REQUEST_CAP_CONTAINERS.has(containerName)) return;
      const initializer = ts.isPropertyAssignment(property)
        ? property.initializer
        : property.name;
      const resolvedNested = tsConstObjectExpression(initializer);
      if (!resolvedNested) return;
      const nested = findTsObjectCapProperty(resolvedNested.node);
      if (!nested) return;
      candidates.push({
        ...nested,
        associationSafe: nested.associationSafe &&
          !resolvedOptions.indirect &&
          !resolvedNested.indirect &&
          ts.isPropertyAssignment(property) &&
          !tsSuffixMayOverride(options.properties, index, containerName),
        argumentIndex,
        requestOptions: options,
        capOptions: resolvedNested.node,
      });
    });
  }
  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];
  return { ...candidates[0], associationSafe: false };
}

function tsPostgrestCapAssociation(call, member) {
  const optionsIndex = member === "limit" ? 1 : 2;
  if (call.arguments.length <= optionsIndex) {
    return { target: "parent", relationName: "" };
  }
  const options = unwrapTs(call.arguments[optionsIndex]);
  if (!ts.isObjectLiteralExpression(options)) {
    return { target: "ambiguous", relationName: "" };
  }
  let relationName = "";
  for (const property of options.properties) {
    if (ts.isSpreadAssignment(property) ||
      (ts.isComputedPropertyName(property.name) &&
        !tsResolvedPropertyName(property.name))) {
      return { target: "ambiguous", relationName: "" };
    }
    const name = toSnake(tsResolvedPropertyName(property.name));
    if (name === "referenced_table" || name === "foreign_table") {
      if (!ts.isPropertyAssignment(property)) {
        return { target: "ambiguous", relationName: "" };
      }
      const target = tsStaticString(property.initializer);
      if (!target) return { target: "ambiguous", relationName: "" };
      relationName = target;
    }
  }
  return relationName
    ? { target: "relation", relationName }
    : { target: "parent", relationName: "" };
}

function tsPostgrestCapTarget(call, member) {
  return tsPostgrestCapAssociation(call, member).target;
}

function tsPropertyValue(property) {
  if (ts.isPropertyAssignment(property)) return property.initializer;
  if (ts.isShorthandPropertyAssignment(property)) return property.name;
  return null;
}

function tsRelationCapsInSelection(
  selectionExpression,
  relationPath,
  capNames,
  nestedContainerNames,
  output,
) {
  const resolvedSelection = tsConstObjectExpression(selectionExpression);
  if (!resolvedSelection) return;
  for (const relationProperty of resolvedSelection.node.properties) {
    const relationValue = tsPropertyValue(relationProperty);
    const relationName = tsResolvedPropertyName(relationProperty.name);
    if (!relationValue || !relationName) continue;
    const relationOptions = tsConstObjectExpression(relationValue);
    if (!relationOptions) continue;
    const cap = findTsObjectCapProperty(relationOptions.node);
    if (cap && capNames.has(toSnake(cap.name))) {
      output.push({
        kind: cap.name,
        node: cap.node,
        capProperty: cap.node,
        associationSafe: false,
        relationPath: [...relationPath, relationName],
      });
    }
    for (const nestedContainer of relationOptions.node.properties) {
      const containerName = toSnake(
        tsResolvedPropertyName(nestedContainer.name),
      );
      const nestedValue = tsPropertyValue(nestedContainer);
      if (!nestedValue || !nestedContainerNames.has(containerName)) continue;
      tsRelationCapsInSelection(
        nestedValue,
        [...relationPath, relationName],
        capNames,
        nestedContainerNames,
        output,
      );
    }
  }
}

const PRISMA_RELATION_CONTAINERS = new Set(["include", "select"]);
const PRISMA_RELATION_CAPS = new Set(["take"]);
const GENERIC_RELATION_CONTAINERS = new Set([
  "embed",
  "expand",
  "include",
  "includes",
  "relations",
]);

function tsStructuredRelationCaps(call, prismaCall) {
  const output = [];
  const containerNames = prismaCall
    ? PRISMA_RELATION_CONTAINERS
    : GENERIC_RELATION_CONTAINERS;
  const capNames = prismaCall ? PRISMA_RELATION_CAPS : CAP_KEYS;
  for (const argument of call.arguments) {
    const options = tsConstObjectExpression(argument);
    if (!options) continue;
    for (const container of options.node.properties) {
      const containerName = toSnake(tsResolvedPropertyName(container.name));
      const value = tsPropertyValue(container);
      if (!value || !containerNames.has(containerName)) continue;
      tsRelationCapsInSelection(
        value,
        [],
        capNames,
        containerNames,
        output,
      );
    }
  }
  return output;
}

function tsRelationCapEvidence(expression, sourceFile) {
  const root = unwrapTs(expression);
  const origins = [];
  function visit(node) {
    if (!node) return;
    if (node !== root && isTsFunctionLike(node)) return;
    if (ts.isCallExpression(node)) {
      const callee = tsCalleeName(node, sourceFile);
      if (COMPLETE_CALL_RE.test(callee)) return;
      const member = tsCallMemberName(node.expression);
      if (CAP_MEMBERS.has(member)) {
        const association = tsPostgrestCapAssociation(node, member);
        if (association.target === "relation") {
          origins.push({
            kind: member,
            node,
            associationSafe: false,
            relationPath: [association.relationName],
          });
        }
      }
      if (member === "findmany") {
        origins.push(...tsStructuredRelationCaps(node, true));
      } else if (SERVER_CALL_RE.test(callee)) {
        origins.push(...tsStructuredRelationCaps(node, false));
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  const unique = new Map();
  for (const origin of origins) {
    unique.set(
      `${origin.kind}:${origin.node.pos}:${origin.relationPath.join(".")}`,
      origin,
    );
  }
  return [...unique.values()];
}

function tsParentCapBindingNode(capCall, root) {
  let current = capCall;
  while (current !== root) {
    const access = current.parent;
    if (
      !access ||
      (!ts.isPropertyAccessExpression(access) &&
        !ts.isElementAccessExpression(access)) ||
      access.expression !== current
    ) return capCall;
    const wrapper = access.parent;
    if (!ts.isCallExpression(wrapper) || wrapper.expression !== access) {
      return capCall;
    }
    const member = tsCallMemberName(wrapper.expression);
    if (
      !CAP_MEMBERS.has(member) ||
      tsPostgrestCapTarget(wrapper, member) !== "relation"
    ) return capCall;
    current = wrapper;
  }
  return root;
}

function tsInputCardinalityBound(call, property) {
  if (
    tsCallMemberName(call.expression) !== "findmany" ||
    property.name !== "take" ||
    property.associationSafe === false ||
    !ts.isPropertyAssignment(property.node) ||
    !call.arguments[0]
  ) return false;
  const options = unwrapTs(call.arguments[0]);
  if (
    !ts.isObjectLiteralExpression(options) ||
    property.node.parent !== options
  ) return false;
  if (options.properties.some((candidate) => {
    const name = toSnake(tsResolvedPropertyName(candidate.name));
    return name === "cursor" || name === "skip";
  })) return false;
  const cap = unwrapTs(property.node.initializer);
  if (
    !ts.isPropertyAccessExpression(cap) || cap.name.text !== "length" ||
    !ts.isIdentifier(cap.expression)
  ) return false;
  const cardinalityName = cap.expression.text;
  const whereIndex = options.properties.findIndex((candidate) =>
    ts.isPropertyAssignment(candidate) &&
    toSnake(tsResolvedPropertyName(candidate.name)) === "where"
  );
  if (whereIndex < 0) return false;
  const whereProperty = options.properties[whereIndex];
  if (
    !ts.isPropertyAssignment(whereProperty) ||
    tsSuffixMayOverride(options.properties, whereIndex, "where")
  ) return false;
  const where = unwrapTs(whereProperty.initializer);
  if (!ts.isObjectLiteralExpression(where)) return false;
  const idIndex = where.properties.findIndex((candidate) =>
    ts.isPropertyAssignment(candidate) &&
    toSnake(tsResolvedPropertyName(candidate.name)) === "id"
  );
  if (idIndex < 0) return false;
  const idProperty = where.properties[idIndex];
  if (
    !ts.isPropertyAssignment(idProperty) ||
    tsSuffixMayOverride(where.properties, idIndex, "id")
  ) return false;
  const idFilter = unwrapTs(idProperty.initializer);
  if (!ts.isObjectLiteralExpression(idFilter)) return false;
  const inIndex = idFilter.properties.findIndex((candidate) =>
    ts.isPropertyAssignment(candidate) &&
    toSnake(tsResolvedPropertyName(candidate.name)) === "in"
  );
  if (inIndex < 0) return false;
  const inProperty = idFilter.properties[inIndex];
  return Boolean(
    ts.isPropertyAssignment(inProperty) &&
    !tsSuffixMayOverride(idFilter.properties, inIndex, "in") &&
    ts.isIdentifier(unwrapTs(inProperty.initializer)) &&
    unwrapTs(inProperty.initializer).text === cardinalityName
  );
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
    if (node !== root && isTsFunctionLike(node)) return;
    if (ts.isCallExpression(node)) {
      const callee = tsCalleeName(node, sourceFile);
      if (COMPLETE_CALL_RE.test(callee)) return;
      const member = tsCallMemberName(node.expression);
      if (CAP_MEMBERS.has(member)) {
        const target = tsPostgrestCapTarget(node, member);
        if (target !== "relation") {
          answer = {
            kind: member,
            node,
            bindingNode: tsParentCapBindingNode(node, root),
            associationSafe: target === "parent",
          };
          return;
        }
      }
      const property = member === "findmany"
        ? findTsTopLevelCapProperty(node)
        : findTsRequestCapProperty(node);
      if (
        property &&
        (member === "findmany" || SERVER_CALL_RE.test(callee)) &&
        !tsInputCardinalityBound(node, property)
      ) {
        answer = {
          kind: property.name,
          node,
          bindingNode: node,
          capProperty: property.node,
          associationSafe: property.associationSafe,
          argumentIndex: property.argumentIndex,
          requestOptions: property.requestOptions,
          capOptions: property.capOptions,
        };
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

function tsBindingDeclarationForName(name, owner, targetName) {
  if (ts.isIdentifier(name)) {
    return name.text === targetName ? owner : null;
  }
  for (const element of name.elements) {
    if (ts.isOmittedExpression(element)) continue;
    const match = tsBindingDeclarationForName(
      element.name,
      element,
      targetName,
    );
    if (match) return match;
  }
  return null;
}

function tsCapBindings(declaration, evidence, initializer) {
  return tsCapBindingNames(declaration.name, evidence, initializer).map(
    (name) => ({
      name,
      bindingDeclaration: tsBindingDeclarationForName(
        declaration.name,
        declaration,
        name,
      ),
    }),
  );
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

function tsBindingEntries(name, owner, output = []) {
  if (ts.isIdentifier(name)) {
    output.push({ name: name.text, bindingDeclaration: owner });
    return output;
  }
  for (const element of name.elements) {
    if (!ts.isOmittedExpression(element)) {
      tsBindingEntries(element.name, element, output);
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

function tsIdentifierIsValueReference(identifier) {
  const parent = identifier.parent;
  if (!parent) return true;
  if (
    (ts.isPropertyAccessExpression(parent) && parent.name === identifier) ||
    (ts.isPropertyAssignment(parent) && parent.name === identifier) ||
    (ts.isMethodDeclaration(parent) && parent.name === identifier) ||
    (ts.isPropertyDeclaration(parent) && parent.name === identifier) ||
    (ts.isPropertySignature(parent) && parent.name === identifier) ||
    (ts.isMethodSignature(parent) && parent.name === identifier) ||
    (ts.isBindingElement(parent) &&
      (parent.name === identifier || parent.propertyName === identifier)) ||
    ((ts.isVariableDeclaration(parent) || ts.isParameter(parent)) &&
      parent.name === identifier) ||
    ((ts.isFunctionDeclaration(parent) || ts.isFunctionExpression(parent) ||
      ts.isClassDeclaration(parent) || ts.isClassExpression(parent) ||
      ts.isEnumDeclaration(parent)) && parent.name === identifier) ||
    ts.isImportSpecifier(parent) ||
    ts.isImportClause(parent) ||
    ts.isNamespaceImport(parent) ||
    ts.isImportEqualsDeclaration(parent) ||
    ts.isExportSpecifier(parent) ||
    (ts.isLabeledStatement(parent) && parent.label === identifier) ||
    (ts.isBreakStatement(parent) && parent.label === identifier) ||
    (ts.isContinueStatement(parent) && parent.label === identifier)
  ) return false;
  return true;
}

function tsExpressionIdentifierNodes(node, output = []) {
  if (!node) return output;
  if (ts.isIdentifier(node) && tsIdentifierIsValueReference(node)) {
    output.push(node);
  }
  ts.forEachChild(node, (child) => {
    tsExpressionIdentifierNodes(child, output);
  });
  return output;
}

function tsThisBindingScope(node) {
  let current = node.parent;
  while (current) {
    if (isTsFunctionLike(current) && !ts.isArrowFunction(current)) return current;
    if (ts.isSourceFile(current)) return current;
    current = current.parent;
  }
  return null;
}

function tsBindingLocationKey(declaration) {
  const canonical = tsCanonicalBindingDeclaration(declaration);
  return canonical ? `@binding:${canonical.pos}:${canonical.end}` : "";
}

function tsReferenceLocationKey(expression) {
  const node = unwrapTs(expression);
  if (!node) return "";
  if (ts.isIdentifier(node)) {
    const binding = tsLexicalBinding(node);
    return binding ? tsBindingLocationKey(binding) : "";
  }
  if (node.kind === ts.SyntaxKind.ThisKeyword) {
    const scope = tsThisBindingScope(node);
    return scope ? `@this:${scope.pos}:${scope.end}` : "";
  }
  if (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    const base = tsReferenceLocationKey(node.expression);
    const member = ts.isPropertyAccessExpression(node)
      ? node.name.text
      : tsStaticString(node.argumentExpression);
    return base && member != null ? `${base}.${member}` : "";
  }
  return "";
}

function tsTargetLocationKey(target) {
  const node = unwrapTs(target);
  if (ts.isIdentifier(node)) {
    if (
      (ts.isVariableDeclaration(node.parent) || ts.isParameter(node.parent)) &&
      node.parent.name === node
    ) return tsBindingLocationKey(node.parent);
    if (ts.isBindingElement(node.parent) && node.parent.name === node) {
      return tsBindingLocationKey(node.parent);
    }
  }
  return tsReferenceLocationKey(node);
}

function tsOriginMatchesIdentifier(origin, identifier) {
  return !origin.bindingDeclaration ||
    tsSameBinding(tsLexicalBinding(identifier), origin.bindingDeclaration);
}

function tsReferencesProvenance(node, provenance) {
  return tsOriginsFor(node, provenance).length > 0;
}

function tsOriginsFor(node, provenance) {
  const origins = new Map();
  for (const identifier of tsExpressionIdentifierNodes(node)) {
    for (const origin of provenance.get(identifier.text) ?? []) {
      if (!tsOriginMatchesIdentifier(origin, identifier)) continue;
      origins.set(tsOriginIdentity(origin), origin);
    }
  }
  function visitLocations(current) {
    if (
      ts.isPropertyAccessExpression(current) ||
      ts.isElementAccessExpression(current)
    ) {
      const key = tsReferenceLocationKey(current);
      for (const origin of provenance.get(key) ?? []) {
        origins.set(tsOriginIdentity(origin), origin);
      }
    }
    ts.forEachChild(current, visitLocations);
  }
  visitLocations(node);
  return [...origins.values()];
}

function tsHasBindingOrigins(provenance, name, bindingDeclaration) {
  return (provenance.get(name) ?? []).some((origin) =>
    tsSameBinding(origin.bindingDeclaration, bindingDeclaration)
  );
}

function tsSetBindingOrigins(
  provenance,
  name,
  bindingDeclaration,
  origins,
  merge = false,
) {
  const existing = provenance.get(name) ?? [];
  const retained = existing.filter((origin) =>
    !tsSameBinding(origin.bindingDeclaration, bindingDeclaration)
  );
  const sameBinding = merge
    ? existing.filter((origin) =>
      tsSameBinding(origin.bindingDeclaration, bindingDeclaration)
    )
    : [];
  const unique = new Map();
  for (const origin of [...sameBinding, ...origins]) {
    unique.set(tsOriginIdentity(origin), origin);
  }
  provenance.set(name, [...retained, ...unique.values()]);
}

function tsSetLocationOrigins(provenance, key, origins, merge = false) {
  if (!key) return false;
  const unique = new Map();
  if (merge) {
    for (const origin of provenance.get(key) ?? []) {
      unique.set(tsOriginIdentity(origin), origin);
    }
  }
  for (const origin of origins) unique.set(tsOriginIdentity(origin), origin);
  provenance.set(key, [...unique.values()]);
  return true;
}

function tsPropagateObjectProperties(targetKey, expression, provenance) {
  const object = tsConstObjectExpression(expression);
  if (!targetKey || !object) return false;
  let changed = false;
  for (const property of object.node.properties) {
    if (ts.isSpreadAssignment(property)) {
      changed = tsPropagateObjectProperties(
        targetKey,
        property.expression,
        provenance,
      ) || changed;
      continue;
    }
    const name = tsResolvedPropertyName(property.name);
    const value = tsPropertyValue(property);
    if (!name || !value) continue;
    const key = `${targetKey}.${name}`;
    const origins = tsOriginsFor(value, provenance);
    tsSetLocationOrigins(provenance, key, origins);
    changed = true;
    if (ts.isObjectLiteralExpression(unwrapTs(value))) {
      changed = tsPropagateObjectProperties(key, value, provenance) || changed;
    }
  }
  return changed;
}

function tsPropagateLocationSubtree(targetKey, expression, provenance) {
  const sourceKey = tsReferenceLocationKey(expression);
  if (!targetKey || !sourceKey || targetKey === sourceKey) return false;
  let changed = false;
  for (const [key, origins] of [...provenance.entries()]) {
    if (!key.startsWith(`${sourceKey}.`)) continue;
    const destination = `${targetKey}${key.slice(sourceKey.length)}`;
    const existing = provenance.get(destination) ?? [];
    const identities = new Set(existing.map(tsOriginIdentity));
    const additions = origins.filter((origin) =>
      !identities.has(tsOriginIdentity(origin))
    );
    if (!additions.length) continue;
    tsSetLocationOrigins(provenance, destination, additions, true);
    changed = true;
  }
  return changed;
}

function tsTargetBindingDeclaration(identifier) {
  if (!ts.isIdentifier(identifier)) return null;
  const parent = identifier.parent;
  if (
    ts.isVariableDeclaration(parent) && parent.name === identifier ||
    ts.isParameter(parent) && parent.name === identifier ||
    ts.isBindingElement(parent) && parent.name === identifier
  ) return parent;
  return tsLexicalBinding(identifier);
}

function tsEffectiveObjectProperty(object, propertyName, seen = new Set()) {
  for (let index = object.properties.length - 1; index >= 0; index -= 1) {
    const property = object.properties[index];
    if (ts.isSpreadAssignment(property)) {
      const spread = tsConstObjectExpression(property.expression, seen);
      if (!spread) return null;
      const nested = tsEffectiveObjectProperty(
        spread.node,
        propertyName,
        seen,
      );
      if (nested) return nested;
      continue;
    }
    const name = tsResolvedPropertyName(property.name);
    if (!name && ts.isComputedPropertyName(property.name)) return null;
    if (name !== propertyName) continue;
    return tsPropertyValue(property);
  }
  return null;
}

function tsObjectPatternEntries(pattern) {
  const entries = [];
  if (ts.isObjectBindingPattern(pattern)) {
    for (const element of pattern.elements) {
      if (element.dotDotDotToken) {
        entries.push({
          propertyName: "",
          target: element.name,
          defaultValue: element.initializer,
          rest: true,
        });
        continue;
      }
      const propertyName = tsResolvedPropertyName(element.propertyName) ||
        (ts.isIdentifier(element.name) ? element.name.text : "");
      if (propertyName) {
        entries.push({
          propertyName,
          target: element.name,
          defaultValue: element.initializer,
          rest: false,
        });
      }
    }
  } else if (ts.isObjectLiteralExpression(pattern)) {
    for (const property of pattern.properties) {
      if (ts.isSpreadAssignment(property)) {
        entries.push({
          propertyName: "",
          target: property.expression,
          defaultValue: null,
          rest: true,
        });
      } else if (ts.isShorthandPropertyAssignment(property)) {
        entries.push({
          propertyName: property.name.text,
          target: property.name,
          defaultValue: property.objectAssignmentInitializer,
          rest: false,
        });
      } else if (ts.isPropertyAssignment(property)) {
        const propertyName = tsResolvedPropertyName(property.name);
        if (propertyName) {
          const initializer = unwrapTs(property.initializer);
          if (
            ts.isBinaryExpression(initializer) &&
            initializer.operatorToken.kind === ts.SyntaxKind.EqualsToken
          ) {
            entries.push({
              propertyName,
              target: initializer.left,
              defaultValue: initializer.right,
              rest: false,
            });
          } else {
            entries.push({
              propertyName,
              target: property.initializer,
              defaultValue: null,
              rest: false,
            });
          }
        }
      }
    }
  }
  return entries;
}

function tsArrayPatternEntries(pattern) {
  const entries = [];
  const elements = ts.isArrayBindingPattern(pattern)
    ? pattern.elements
    : ts.isArrayLiteralExpression(pattern)
      ? pattern.elements
      : [];
  elements.forEach((element, index) => {
    if (ts.isOmittedExpression(element)) return;
    if (ts.isBindingElement(element)) {
      entries.push({
        index,
        target: element.name,
        defaultValue: element.initializer,
        rest: Boolean(element.dotDotDotToken),
      });
    } else if (ts.isSpreadElement(element)) {
      entries.push({
        index,
        target: element.expression,
        defaultValue: null,
        rest: true,
      });
    } else {
      const value = unwrapTs(element);
      if (
        ts.isBinaryExpression(value) &&
        value.operatorToken.kind === ts.SyntaxKind.EqualsToken
      ) {
        entries.push({
          index,
          target: value.left,
          defaultValue: value.right,
          rest: false,
        });
      } else {
        entries.push({
          index,
          target: element,
          defaultValue: null,
          rest: false,
        });
      }
    }
  });
  return entries;
}

function tsBindProjectedOrigins(target, origins, provenance) {
  const node = unwrapTs(target);
  if (!ts.isIdentifier(node) || !origins.length) return false;
  const bindingDeclaration = tsTargetBindingDeclaration(node);
  if (!bindingDeclaration || tsHasBindingOrigins(
    provenance,
    node.text,
    bindingDeclaration,
  )) return false;
  tsSetBindingOrigins(
    provenance,
    node.text,
    bindingDeclaration,
    origins.map((origin) => ({ ...origin, bindingDeclaration })),
  );
  return true;
}

function tsProjectPatternAliases(pattern, source, provenance) {
  const target = unwrapTs(pattern);
  const value = unwrapTs(source);
  if (ts.isIdentifier(target)) {
    if (!tsIsCollectionAlias(value, provenance)) return false;
    return tsBindProjectedOrigins(
      target,
      tsOriginsFor(value, provenance),
      provenance,
    );
  }
  if (
    ts.isArrayBindingPattern(target) ||
    ts.isArrayLiteralExpression(target)
  ) {
    let changed = false;
    const entries = tsArrayPatternEntries(target);
    for (const entry of entries) {
      if (entry.defaultValue) {
        changed = tsProjectPatternAliases(
          entry.target,
          entry.defaultValue,
          provenance,
        ) || changed;
      }
      if (entry.rest && tsReferencesProvenance(value, provenance)) {
        changed = tsBindProjectedOrigins(
          entry.target,
          tsOriginsFor(value, provenance),
          provenance,
        ) || changed;
      }
      if (!ts.isArrayLiteralExpression(value)) continue;
      const sourceElement = value.elements[entry.index];
      if (!sourceElement || ts.isOmittedExpression(sourceElement) ||
        ts.isSpreadElement(sourceElement)) continue;
      changed = tsProjectPatternAliases(
        entry.target,
        sourceElement,
        provenance,
      ) || changed;
    }
    return changed;
  }
  if (
    ts.isObjectBindingPattern(target) ||
    ts.isObjectLiteralExpression(target)
  ) {
    let changed = false;
    const sourceKey = tsReferenceLocationKey(value);
    for (const entry of tsObjectPatternEntries(target)) {
      if (entry.defaultValue) {
        changed = tsProjectPatternAliases(
          entry.target,
          entry.defaultValue,
          provenance,
        ) || changed;
      }
      if (entry.rest) {
        changed = tsPropagateLocationSubtree(
          tsTargetLocationKey(entry.target),
          value,
          provenance,
        ) || changed;
        continue;
      }
      const sourceValue = ts.isObjectLiteralExpression(value)
        ? tsEffectiveObjectProperty(value, entry.propertyName)
        : null;
      if (sourceValue) {
        changed = tsProjectPatternAliases(
          entry.target,
          sourceValue,
          provenance,
        ) || changed;
        continue;
      }
      const origins = sourceKey
        ? provenance.get(`${sourceKey}.${entry.propertyName}`) ?? []
        : [];
      changed = tsBindProjectedOrigins(
        entry.target,
        origins,
        provenance,
      ) || changed;
    }
    return changed;
  }
  return false;
}

function tsProjectRelationPattern(
  pattern,
  source,
  relationProvenance,
  projectedOrigins = null,
) {
  const target = unwrapTs(pattern);
  const value = unwrapTs(source);
  const origins = projectedOrigins ?? tsRelationAliasOrigins(
    value,
    relationProvenance,
  );
  if (ts.isIdentifier(target)) {
    return tsBindProjectedOrigins(target, origins, relationProvenance);
  }
  if (
    ts.isArrayBindingPattern(target) ||
    ts.isArrayLiteralExpression(target)
  ) {
    const literal = ts.isArrayLiteralExpression(value) ? value : null;
    const collectionOrigins = projectedOrigins ?? tsOriginsFor(
      value,
      relationProvenance,
    );
    let changed = false;
    for (const { index, target: child } of tsArrayPatternEntries(target)) {
      if (literal) {
        const sourceElement = literal.elements[index];
        if (!sourceElement || ts.isOmittedExpression(sourceElement) ||
          ts.isSpreadElement(sourceElement)) continue;
        changed = tsProjectRelationPattern(
          child,
          sourceElement,
          relationProvenance,
        ) || changed;
      } else {
        const rowOrigins = collectionOrigins.map((origin) => ({
          ...origin,
          relationRowBinding: true,
        }));
        changed = tsProjectRelationPattern(
          child,
          value,
          relationProvenance,
          rowOrigins,
        ) || changed;
      }
    }
    return changed;
  }
  if (
    ts.isObjectBindingPattern(target) ||
    ts.isObjectLiteralExpression(target)
  ) {
    let changed = false;
    const sourceKey = tsReferenceLocationKey(value);
    for (const entry of tsObjectPatternEntries(target)) {
      const sourceValue = ts.isObjectLiteralExpression(value)
        ? tsEffectiveObjectProperty(value, entry.propertyName)
        : null;
      if (sourceValue) {
        changed = tsProjectRelationPattern(
          entry.target,
          sourceValue,
          relationProvenance,
        ) || changed;
        continue;
      }
      const propertyOrigins = origins.flatMap((origin) => {
        if (!origin.relationRowBinding ||
          origin.relationPath?.[0] !== entry.propertyName) return [];
        const remainder = origin.relationPath.slice(1);
        return [{
          ...origin,
          relationPath: remainder,
          relationRowBinding: false,
          relationConsumed: remainder.length === 0,
        }];
      });
      const located = sourceKey
        ? relationProvenance.get(`${sourceKey}.${entry.propertyName}`) ?? []
        : [];
      changed = tsProjectRelationPattern(
        entry.target,
        sourceValue ?? value,
        relationProvenance,
        [...propertyOrigins, ...located],
      ) || changed;
    }
    return changed;
  }
  return false;
}

function tsStaticAccessChain(expression) {
  const properties = [];
  let node = unwrapTs(expression);
  while (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    if (ts.isPropertyAccessExpression(node)) {
      properties.unshift(node.name.text);
    } else {
      const member = tsStaticString(node.argumentExpression);
      properties.unshift(member ?? "[]");
    }
    node = unwrapTs(node.expression);
  }
  return ts.isIdentifier(node)
    ? { root: node, properties }
    : null;
}

function tsPropertiesStartWith(properties, expected) {
  return expected.every((name, index) => properties[index] === name);
}

function tsNodeHasRelationAccess(node, bindingDeclaration, relationPath) {
  let matched = false;
  function visit(current) {
    if (matched) return;
    if (
      ts.isPropertyAccessExpression(current) ||
      ts.isElementAccessExpression(current)
    ) {
      const chain = tsStaticAccessChain(current);
      if (
        chain &&
        tsSameBinding(tsLexicalBinding(chain.root), bindingDeclaration) &&
        tsPropertiesStartWith(chain.properties, relationPath)
      ) {
        matched = true;
        return;
      }
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return matched;
}

function tsRelationPathConsumed(node, origin) {
  const bindingDeclaration = origin.bindingDeclaration;
  if (!bindingDeclaration || !origin.relationPath?.length) return false;
  if (
    origin.relationRowBinding &&
    tsNodeHasRelationAccess(node, bindingDeclaration, origin.relationPath)
  ) return true;

  let consumed = false;
  function visit(current) {
    if (consumed) return;
    if (
      ts.isPropertyAccessExpression(current) ||
      ts.isElementAccessExpression(current)
    ) {
      const chain = tsStaticAccessChain(current);
      if (
        chain &&
        tsSameBinding(tsLexicalBinding(chain.root), bindingDeclaration)
      ) {
        const elementIndex = chain.properties.indexOf("[]");
        if (
          elementIndex >= 0 &&
          tsPropertiesStartWith(
            chain.properties.slice(elementIndex + 1),
            origin.relationPath,
          )
        ) {
          consumed = true;
          return;
        }
      }
    }
    if (
      ts.isCallExpression(current) &&
      (ts.isPropertyAccessExpression(current.expression) ||
        ts.isElementAccessExpression(current.expression))
    ) {
      const receiver = current.expression.expression;
      const receiverKey = tsReferenceLocationKey(receiver);
      const bindingKey = tsBindingLocationKey(bindingDeclaration);
      if (receiverKey === bindingKey) {
        const member = tsCallMemberName(current.expression);
        const callback = current.arguments.find(isTsFunctionLike);
        const parameterIndex = member === "reduce" || member === "reduceright"
          ? 1
          : 0;
        const parameter = callback?.parameters?.[parameterIndex];
        if (
          parameter &&
          ts.isIdentifier(parameter.name) &&
          tsNodeHasRelationAccess(
            callback.body,
            parameter,
            origin.relationPath,
          )
        ) {
          consumed = true;
          return;
        }
      }
    }
    if (ts.isForOfStatement(current)) {
      const expressionKey = tsReferenceLocationKey(current.expression);
      const bindingKey = tsBindingLocationKey(bindingDeclaration);
      const declaration = current.initializer;
      if (
        expressionKey === bindingKey &&
        ts.isVariableDeclarationList(declaration) &&
        declaration.declarations.length === 1 &&
        ts.isIdentifier(declaration.declarations[0].name) &&
        tsNodeHasRelationAccess(
          current.statement,
          declaration.declarations[0],
          origin.relationPath,
        )
      ) {
        consumed = true;
        return;
      }
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return consumed;
}

function tsRelationOriginsFor(node, relationProvenance) {
  const origins = new Map();
  for (const identifier of tsExpressionIdentifierNodes(node)) {
    for (const origin of relationProvenance.get(identifier.text) ?? []) {
      if (!tsOriginMatchesIdentifier(origin, identifier)) continue;
      if (
        origin.relationConsumed ||
        tsRelationPathConsumed(node, origin)
      ) {
        origins.set(tsOriginIdentity(origin), origin);
      }
    }
  }
  return [...origins.values()];
}

function tsCombinedProvenance(provenance, relationProvenance) {
  const combined = new Map(provenance);
  for (const [name, origins] of relationProvenance) {
    combined.set(name, [...(combined.get(name) ?? []), ...origins]);
  }
  return combined;
}

function tsRelevantOriginsFor(node, provenance, relationProvenance) {
  const origins = new Map();
  for (const origin of tsOriginsFor(node, provenance)) {
    origins.set(tsOriginIdentity(origin), origin);
  }
  for (const origin of tsRelationOriginsFor(node, relationProvenance)) {
    origins.set(tsOriginIdentity(origin), origin);
  }
  return [...origins.values()];
}

function tsRelationAliasOrigins(expression, relationProvenance) {
  const origins = new Map();
  for (const origin of tsOriginsFor(expression, relationProvenance)) {
    const consumed = origin.relationConsumed ||
      tsRelationPathConsumed(expression, origin);
    if (!consumed && !tsIsCollectionAlias(expression, relationProvenance)) {
      continue;
    }
    const propagated = { ...origin, relationConsumed: consumed };
    origins.set(tsOriginIdentity(propagated), propagated);
  }
  return [...origins.values()];
}

function tsIsCollectionAlias(expression, provenance) {
  const node = unwrapTs(expression);
  if (!node || !tsReferencesProvenance(node, provenance)) return false;
  if (ts.isIdentifier(node)) return true;
  if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
    const locationKey = tsReferenceLocationKey(node);
    if (locationKey && (provenance.get(locationKey)?.length ?? 0) > 0) {
      return true;
    }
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
  if (ts.isConditionalExpression(node)) {
    return tsReferencesProvenance(node.whenTrue, provenance) ||
      tsReferencesProvenance(node.whenFalse, provenance);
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

function tsMarkerComparisonMatches(
  expression,
  provenance,
  relevantOrigins,
  partialMarker,
) {
  if (relevantOrigins.length !== 1) return false;
  const comparison = unwrapTs(expression);
  if (!ts.isBinaryExpression(comparison)) return false;
  const binding = tsDirectLengthBinding(comparison.left, provenance);
  if (
    !binding?.origins.some((origin) =>
      tsOriginIdentity(origin) === tsOriginIdentity(relevantOrigins[0])
    ) ||
    !tsSameBinding(
      binding.bindingDeclaration,
      relevantOrigins[0].bindingDeclaration,
    ) ||
    !tsStableDirectOriginBinding(
      binding.name,
      comparison,
      relevantOrigins[0],
    ) ||
    !tsOriginStableUntil(
      relevantOrigins[0],
      comparison,
      provenance,
    )
  ) return false;
  const threshold = tsStaticInteger(
    comparison.right,
    comparison.getSourceFile(),
  );
  if (threshold == null || tsCapBoundValue(relevantOrigins[0]) !== threshold) {
    return false;
  }
  const operator = comparison.operatorToken.kind;
  return partialMarker
    ? operator === ts.SyntaxKind.GreaterThanEqualsToken ||
        operator === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        operator === ts.SyntaxKind.EqualsEqualsToken
    : operator === ts.SyntaxKind.LessThanToken;
}

function tsMarkerIsExplicit(property, provenance, relevantOrigins) {
  if (!ts.isPropertyAssignment(property)) return false;
  const name = toSnake(tsResolvedPropertyName(property.name));
  if (!COMPLETENESS_MARKER_RE.test(name)) return false;
  const expression = property.initializer;
  const partialMarker = /^(?:has_?more|more_?available|truncated|may_?be_?truncated|is_?truncated|partial|is_?partial)$/.test(
    name,
  );
  if (partialMarker) {
    return expression.kind === ts.SyntaxKind.TrueKeyword ||
      tsMarkerComparisonMatches(
        expression,
        provenance,
        relevantOrigins,
        true,
      );
  }
  if (/^(?:complete|is_?complete)$/.test(name)) {
    return expression.kind === ts.SyntaxKind.FalseKeyword ||
      tsMarkerComparisonMatches(
        expression,
        provenance,
        relevantOrigins,
        false,
      );
  }
  return false;
}

function tsHasExplicitMarker(node, provenance, relevantOrigins) {
  let current = node.parent;
  while (current) {
    if (ts.isObjectLiteralExpression(current)) {
      const statement = tsStatementInBlock(current);
      if (
        !statement ||
        tsClaimStatementMayMutate(statement, provenance, relevantOrigins)
      ) return false;
      return current.properties.some((property, index) => {
        const name = toSnake(tsResolvedPropertyName(property.name));
        return tsMarkerIsExplicit(property, provenance, relevantOrigins) &&
          !tsSuffixMayOverride(current.properties, index, name);
      });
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

function tsOriginIdentity(origin) {
  return [
    origin.kind,
    origin.node.pos,
    origin.capProperty?.pos ?? "",
    origin.relationPath?.join(".") ?? "",
  ].join(":");
}

function tsDirectLengthBinding(expression, provenance) {
  const node = unwrapTs(expression);
  let collection;
  if (
    ts.isPropertyAccessExpression(node) &&
    node.name.text === "length"
  ) {
    collection = unwrapTs(node.expression);
  } else if (
    ts.isElementAccessExpression(node) &&
    node.argumentExpression &&
    ts.isStringLiteralLike(node.argumentExpression) &&
    node.argumentExpression.text === "length"
  ) {
    collection = unwrapTs(node.expression);
  }
  if (!collection || !ts.isIdentifier(collection)) return null;
  return {
    name: collection.text,
    bindingDeclaration: tsLexicalBinding(collection),
    origins: tsOriginsFor(collection, provenance),
  };
}

function tsContainingScope(node) {
  let current = node;
  while (current && !isTsFunctionLike(current) && !ts.isSourceFile(current)) {
    current = current.parent;
  }
  return current;
}

function tsStableDirectOriginBinding(name, useNode, origin) {
  let bindingDeclaration = origin.bindingDeclaration;
  if (!bindingDeclaration || tsBindingName(bindingDeclaration) !== name) {
    const references = tsExpressionIdentifierNodes(useNode).filter(
      (identifier) => identifier.text === name,
    );
    const declarations = new Set(
      references.map(tsLexicalBinding).filter(Boolean),
    );
    if (declarations.size !== 1) return null;
    [bindingDeclaration] = declarations;
  }
  const bindingScope = tsBindingScope(bindingDeclaration);
  if (
    !bindingScope ||
    bindingScope.pos > useNode.pos ||
    useNode.end > bindingScope.end
  ) return null;
  let declaration = bindingDeclaration;
  while (ts.isBindingElement(declaration)) {
    declaration = declaration.parent?.parent;
    if (!declaration) return null;
  }
  if (
    !ts.isVariableDeclaration(declaration) ||
    !declaration.initializer ||
    !ts.isVariableDeclarationList(declaration.parent) ||
    declaration.parent.declarations.length !== 1 ||
    !(declaration.parent.flags & ts.NodeFlags.Const)
  ) return null;
  const initializer = declaration.initializer;
  return (
    declaration.getStart() < useNode.getStart() &&
    unwrapTs(initializer) === (origin.bindingNode ?? origin.node)
  ) ? declaration : null;
}

function tsStableClaimBindings(node, provenance, relevantOrigins) {
  const relevant = new Set(relevantOrigins.map(tsOriginIdentity));
  const bindings = new Map();
  function visit(current) {
    if (current !== node && isTsFunctionLike(current)) return;
    if (ts.isIdentifier(current) && provenance.has(current.text)) {
      for (const origin of provenance.get(current.text)) {
        const identity = tsOriginIdentity(origin);
        const declaration = tsStableDirectOriginBinding(
          current.text,
          node,
          origin,
        );
        if (
          relevant.has(identity) &&
          declaration
        ) {
          if (!bindings.has(identity)) bindings.set(identity, new Map());
          bindings.get(identity).set(current.text, declaration);
        }
      }
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return bindings;
}

function tsStatementInBlock(node) {
  let statement = node;
  while (statement.parent && !ts.isBlock(statement.parent)) {
    if (isTsFunctionLike(statement.parent)) return null;
    statement = statement.parent;
  }
  return statement.parent && ts.isBlock(statement.parent) ? statement : null;
}

function tsImmediatelyPrecedes(declaration, guard) {
  const declarationStatement = tsStatementInBlock(declaration);
  if (!declarationStatement || declarationStatement.parent !== guard.parent) {
    return false;
  }
  const siblings = declarationStatement.parent.statements;
  const index = siblings.findIndex(
    (candidate) => candidate === declarationStatement,
  );
  return index >= 0 && siblings[index + 1] === guard;
}

function tsBindingName(node) {
  if (
    ts.isVariableDeclaration(node) ||
    ts.isParameter(node) ||
    ts.isBindingElement(node) ||
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isClassDeclaration(node) ||
    ts.isClassExpression(node) ||
    ts.isEnumDeclaration(node) ||
    ts.isImportSpecifier(node) ||
    ts.isImportClause(node) ||
    ts.isNamespaceImport(node) ||
    ts.isImportEqualsDeclaration(node)
  ) {
    return node.name && ts.isIdentifier(node.name) ? node.name.text : "";
  }
  return "";
}

function tsBindingScope(node) {
  let declaration = node;
  while (ts.isBindingElement(declaration)) {
    declaration = declaration.parent?.parent;
    if (!declaration) return null;
  }
  if (ts.isVariableDeclaration(declaration)) {
    const list = declaration.parent;
    if (!ts.isVariableDeclarationList(list)) {
      return ts.isCatchClause(list) ? list : null;
    }
    const owner = list.parent;
    if (!(list.flags & ts.NodeFlags.BlockScoped)) {
      return tsContainingScope(owner);
    }
    return ts.isVariableStatement(owner) ? owner.parent : owner;
  }
  if (ts.isParameter(declaration)) return declaration.parent;
  if (
    ts.isFunctionExpression(declaration) ||
    ts.isClassExpression(declaration)
  ) return declaration;
  if (
    ts.isImportSpecifier(declaration) ||
    ts.isImportClause(declaration) ||
    ts.isNamespaceImport(declaration) ||
    ts.isImportEqualsDeclaration(declaration)
  ) return declaration.getSourceFile();
  return declaration.parent ?? null;
}

function tsNodeDepth(node) {
  let depth = 0;
  let current = node;
  while (current.parent) {
    depth += 1;
    current = current.parent;
  }
  return depth;
}

const tsLexicalBindingsCache = new WeakMap();

function tsLexicalBindings(sourceFile) {
  if (tsLexicalBindingsCache.has(sourceFile)) {
    return tsLexicalBindingsCache.get(sourceFile);
  }
  const bindings = new Map();
  function visit(node) {
    const name = tsBindingName(node);
    if (name) {
      const scope = tsBindingScope(node);
      if (scope) {
        if (!bindings.has(name)) bindings.set(name, []);
        bindings.get(name).push({
          declaration: node,
          scope,
          depth: tsNodeDepth(scope),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  tsLexicalBindingsCache.set(sourceFile, bindings);
  return bindings;
}

function tsFunctionSlotBinding(declaration) {
  if (ts.isParameter(declaration)) return true;
  let owner = declaration;
  while (ts.isBindingElement(owner)) owner = owner.parent?.parent;
  return Boolean(
    owner &&
    ts.isVariableDeclaration(owner) &&
    ts.isVariableDeclarationList(owner.parent) &&
    !(owner.parent.flags & ts.NodeFlags.BlockScoped),
  );
}

function tsCanonicalBindingDeclaration(declaration) {
  if (!declaration || !tsFunctionSlotBinding(declaration)) return declaration;
  const name = tsBindingName(declaration);
  const scope = tsBindingScope(declaration);
  if (!name || !scope) return declaration;
  const equivalents = (tsLexicalBindings(declaration.getSourceFile()).get(name) ?? [])
    .filter((candidate) =>
      candidate.scope === scope && tsFunctionSlotBinding(candidate.declaration)
    )
    .map((candidate) => candidate.declaration)
    .sort((left, right) => {
      if (ts.isParameter(left) !== ts.isParameter(right)) {
        return ts.isParameter(left) ? -1 : 1;
      }
      return left.getStart() - right.getStart();
    });
  return equivalents[0] ?? declaration;
}

function tsSameBinding(left, right) {
  return Boolean(
    left &&
    right &&
    tsCanonicalBindingDeclaration(left) ===
      tsCanonicalBindingDeclaration(right),
  );
}

function tsLexicalBinding(identifier) {
  if (
    !identifier ||
    !ts.isIdentifier(identifier) ||
    !tsIdentifierIsValueReference(identifier)
  ) {
    return null;
  }
  const candidates = (tsLexicalBindings(identifier.getSourceFile()).get(
    identifier.text,
  ) ?? []).filter(({ scope }) =>
    scope.pos <= identifier.pos && identifier.end <= scope.end
  );
  if (!candidates.length) return null;
  const nearestDepth = Math.max(...candidates.map(({ depth }) => depth));
  const nearest = candidates.filter(({ depth }) => depth === nearestDepth);
  const canonical = new Set(nearest.map(({ declaration }) =>
    tsCanonicalBindingDeclaration(declaration)
  ));
  return canonical.size === 1 ? [...canonical][0] : null;
}

function tsLexicalConstInitializer(identifier) {
  const declaration = tsLexicalBinding(identifier);
  if (
    !declaration ||
    !ts.isVariableDeclaration(declaration) ||
    !declaration.initializer ||
    !ts.isVariableDeclarationList(declaration.parent) ||
    !(declaration.parent.flags & ts.NodeFlags.Const)
  ) return null;
  return declaration.initializer;
}

function tsStaticString(expression, seen = new Set()) {
  const node = unwrapTs(expression);
  if (ts.isStringLiteralLike(node)) return node.text;
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.PlusToken
  ) {
    const left = tsStaticString(node.left, seen);
    const right = tsStaticString(node.right, seen);
    return left == null || right == null ? null : left + right;
  }
  if (!ts.isIdentifier(node) || seen.has(node.text)) return null;
  const initializer = tsLexicalConstInitializer(node);
  if (!initializer || initializer.getStart() >= node.getStart()) return null;
  const nextSeen = new Set(seen);
  nextSeen.add(node.text);
  return tsStaticString(initializer, nextSeen);
}

function tsStaticInteger(expression, sourceFile, seen = new Set()) {
  const node = unwrapTs(expression);
  if (ts.isNumericLiteral(node)) {
    const value = Number(node.text);
    return Number.isSafeInteger(value) ? value : null;
  }
  if (ts.isPrefixUnaryExpression(node)) {
    const operand = tsStaticInteger(node.operand, sourceFile, seen);
    if (operand == null) return null;
    if (node.operator === ts.SyntaxKind.PlusToken) return operand;
    if (node.operator === ts.SyntaxKind.MinusToken) return -operand;
    return null;
  }
  if (ts.isBinaryExpression(node)) {
    const left = tsStaticInteger(node.left, sourceFile, seen);
    const right = tsStaticInteger(node.right, sourceFile, seen);
    if (left == null || right == null) return null;
    let value;
    if (node.operatorToken.kind === ts.SyntaxKind.PlusToken) value = left + right;
    else if (node.operatorToken.kind === ts.SyntaxKind.MinusToken) value = left - right;
    else return null;
    return Number.isSafeInteger(value) ? value : null;
  }
  if (!ts.isIdentifier(node) || seen.has(node.text)) return null;
  const initializer = tsLexicalConstInitializer(node);
  if (!initializer || initializer.getStart() >= node.getStart()) return null;
  const nextSeen = new Set(seen);
  nextSeen.add(node.text);
  return tsStaticInteger(initializer, sourceFile, nextSeen);
}

function tsAffineInteger(expression, variableName, sourceFile) {
  const node = unwrapTs(expression);
  if (ts.isIdentifier(node) && node.text === variableName) {
    return { coefficient: 1, constant: 0 };
  }
  const constant = tsStaticInteger(node, sourceFile);
  if (constant != null) return { coefficient: 0, constant };
  if (!ts.isBinaryExpression(node)) return null;
  const left = tsAffineInteger(node.left, variableName, sourceFile);
  const right = tsAffineInteger(node.right, variableName, sourceFile);
  if (!left || !right) return null;
  if (node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    return {
      coefficient: left.coefficient + right.coefficient,
      constant: left.constant + right.constant,
    };
  }
  if (node.operatorToken.kind === ts.SyntaxKind.MinusToken) {
    return {
      coefficient: left.coefficient - right.coefficient,
      constant: left.constant - right.constant,
    };
  }
  return null;
}

function tsCapBoundValue(origin) {
  if (
    origin.associationSafe === false ||
    !ts.isCallExpression(origin.node)
  ) return null;
  const call = origin.node;
  const sourceFile = origin.sourceFile ?? call.getSourceFile();
  const member = tsCallMemberName(call.expression);
  if (member === "limit" && call.arguments[0]) {
    const value = tsStaticInteger(call.arguments[0], sourceFile);
    return value != null && value >= 0 ? value : null;
  }
  if (member === "range" && call.arguments.length >= 2) {
    const start = tsStaticInteger(call.arguments[0], sourceFile);
    const end = tsStaticInteger(call.arguments[1], sourceFile);
    let value = start == null || end == null ? null : end - start + 1;
    const rangeStart = unwrapTs(call.arguments[0]);
    if (value == null && ts.isIdentifier(rangeStart)) {
      const affineEnd = tsAffineInteger(
        call.arguments[1],
        rangeStart.text,
        sourceFile,
      );
      if (affineEnd?.coefficient === 1) value = affineEnd.constant + 1;
    }
    return value != null && value >= 0 ? value : null;
  }
  if (origin.capProperty && ts.isShorthandPropertyAssignment(origin.capProperty)) {
    const initializer = tsLexicalConstInitializer(origin.capProperty.name);
    if (!initializer) return null;
    const value = tsStaticInteger(initializer, sourceFile);
    return value != null && value >= 0 ? value : null;
  }
  if (!origin.capProperty || !ts.isPropertyAssignment(origin.capProperty)) {
    return null;
  }
  const value = tsStaticInteger(origin.capProperty.initializer, sourceFile);
  return value != null && value >= 0 ? value : null;
}

function tsGuardedOriginIdentities(condition, guard, provenance, claimBindings) {
  const comparison = unwrapTs(condition);
  if (!ts.isBinaryExpression(comparison)) return [];

  const operator = comparison.operatorToken.kind;
  const leftBinding = tsDirectLengthBinding(comparison.left, provenance);
  if (
    !leftBinding?.origins.length ||
    operator !== ts.SyntaxKind.GreaterThanEqualsToken
  ) {
    return [];
  }

  const thresholdValue = tsStaticInteger(
    comparison.right,
    guard.getSourceFile(),
  );
  if (thresholdValue == null || thresholdValue < 0) return [];
  return leftBinding.origins
    .filter((origin) => {
      const declaration = claimBindings
        .get(tsOriginIdentity(origin))
        ?.get(leftBinding.name);
      return (
        declaration &&
        tsImmediatelyPrecedes(declaration, guard) &&
        origin.node.getStart() < guard.getStart() &&
        tsCapBoundValue(origin) === thresholdValue
      );
    })
    .map(tsOriginIdentity);
}

function tsGuardEscapeKind(statement) {
  if (ts.isThrowStatement(statement)) return "throw";
  if (ts.isReturnStatement(statement)) return "return";
  if (!ts.isBlock(statement) || statement.statements.length !== 1) return "";
  const [terminal] = statement.statements;
  if (ts.isThrowStatement(terminal)) return "throw";
  if (ts.isReturnStatement(terminal)) return "return";
  return "";
}

function tsGuardIsOutsideTry(guard) {
  let current = guard.parent;
  while (current) {
    if (isTsFunctionLike(current) || ts.isSourceFile(current)) return true;
    if (ts.isTryStatement(current)) return false;
    current = current.parent;
  }
  return false;
}

const TS_COLLECTION_MUTATORS = new Set([
  "add",
  "clear",
  "copywithin",
  "delete",
  "fill",
  "pop",
  "push",
  "reverse",
  "set",
  "shift",
  "sort",
  "splice",
  "unshift",
]);

const TS_COLLECTION_READ_CALLS = new Set([
  ...AGGREGATORS,
  ...COLLECTION_TRANSFORMS,
  "at",
  "entries",
  "every",
  "find",
  "findindex",
  "includes",
  "indexof",
  "join",
  "keys",
  "some",
  "values",
]);
TS_COLLECTION_READ_CALLS.delete("slice");

function tsNodeReferencesOrigin(node, provenance, identity) {
  return tsOriginsFor(node, provenance).some((origin) =>
    tsOriginIdentity(origin) === identity
  );
}

function tsEffectiveCallableProperty(object, propertyName) {
  for (let index = object.properties.length - 1; index >= 0; index -= 1) {
    const property = object.properties[index];
    if (ts.isSpreadAssignment(property)) {
      const spread = tsConstObjectExpression(property.expression);
      if (!spread) return null;
      const nested = tsEffectiveCallableProperty(spread.node, propertyName);
      if (nested) return nested;
      continue;
    }
    const name = tsResolvedPropertyName(property.name);
    if (!name && ts.isComputedPropertyName(property.name)) return null;
    if (name !== propertyName) continue;
    if (ts.isMethodDeclaration(property)) return property;
    return tsPropertyValue(property);
  }
  return null;
}

function tsCallableAssignmentsBefore(useNode, targetKey, bindingDeclaration) {
  const values = [];
  const scope = tsContainingScope(useNode);
  if (!scope) return values;
  walkTsScope(scope, (candidate) => {
    if (
      !ts.isBinaryExpression(candidate) ||
      candidate.operatorToken.kind !== ts.SyntaxKind.EqualsToken ||
      candidate.getStart() >= useNode.getStart()
    ) return;
    if (targetKey && tsReferenceLocationKey(candidate.left) === targetKey) {
      values.push(candidate.right);
      return;
    }
    const left = unwrapTs(candidate.left);
    if (
      bindingDeclaration &&
      ts.isIdentifier(left) &&
      tsSameBinding(tsLexicalBinding(left), bindingDeclaration)
    ) values.push(candidate.right);
  });
  return values;
}

function tsBindingElementCallableValues(binding) {
  const values = [];
  if (binding.initializer) values.push(binding.initializer);
  const pattern = binding.parent;
  const declaration = pattern?.parent;
  if (!declaration || !ts.isVariableDeclaration(declaration) ||
    !declaration.initializer) return values;
  if (ts.isObjectBindingPattern(pattern)) {
    const propertyName = tsResolvedPropertyName(binding.propertyName) ||
      (ts.isIdentifier(binding.name) ? binding.name.text : "");
    const object = tsConstObjectExpression(declaration.initializer);
    const value = object && propertyName
      ? tsEffectiveCallableProperty(object.node, propertyName)
      : null;
    if (value) values.push(value);
  } else if (ts.isArrayBindingPattern(pattern)) {
    const index = pattern.elements.indexOf(binding);
    const array = unwrapTs(declaration.initializer);
    const value = ts.isArrayLiteralExpression(array) ? array.elements[index] : null;
    if (value && !ts.isOmittedExpression(value) && !ts.isSpreadElement(value)) {
      values.push(value);
    }
  }
  return values;
}

function tsResolvedFunctionTargets(
  expression,
  seenBindings = new Set(),
  useNode = expression,
) {
  const node = unwrapTs(expression);
  if (!node) return [];
  if (isTsFunctionLike(node)) return [node];
  if (ts.isConditionalExpression(node)) {
    return [
      ...tsResolvedFunctionTargets(node.whenTrue, seenBindings, useNode),
      ...tsResolvedFunctionTargets(node.whenFalse, seenBindings, useNode),
    ];
  }
  if (
    ts.isBinaryExpression(node) &&
    (node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
      node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
  ) {
    return [
      ...tsResolvedFunctionTargets(node.left, seenBindings, useNode),
      ...tsResolvedFunctionTargets(node.right, seenBindings, useNode),
    ];
  }
  if (ts.isIdentifier(node)) {
    const declaration = tsLexicalBinding(node);
    const canonical = tsCanonicalBindingDeclaration(declaration);
    if (!canonical || seenBindings.has(canonical)) return [];
    if (ts.isFunctionDeclaration(canonical)) return [canonical];
    const nextSeen = new Set(seenBindings);
    nextSeen.add(canonical);
    let values = [];
    if (ts.isVariableDeclaration(canonical)) {
      if (canonical.initializer) values.push(canonical.initializer);
      values.push(...tsCallableAssignmentsBefore(
        useNode,
        "",
        canonical,
      ));
    } else if (ts.isBindingElement(canonical)) {
      values = tsBindingElementCallableValues(canonical);
    } else if (ts.isParameter(canonical) && canonical.initializer) {
      values.push(canonical.initializer);
    }
    return values.flatMap((value) =>
      tsResolvedFunctionTargets(value, nextSeen, useNode)
    );
  }
  if (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    const member = ts.isPropertyAccessExpression(node)
      ? node.name.text
      : tsStaticString(node.argumentExpression);
    if (!member) return [];
    if (["call", "apply", "bind"].includes(member)) {
      return tsResolvedFunctionTargets(node.expression, seenBindings, useNode);
    }
    const object = tsConstObjectExpression(node.expression);
    const values = [];
    const value = object
      ? tsEffectiveCallableProperty(object.node, member)
      : null;
    if (value) values.push(value);
    values.push(...tsCallableAssignmentsBefore(
      useNode,
      tsReferenceLocationKey(node),
      null,
    ));
    return values.flatMap((candidate) =>
      tsResolvedFunctionTargets(candidate, seenBindings, useNode)
    );
  }
  if (
    ts.isCallExpression(node) &&
    tsCallMemberName(node.expression) === "bind" &&
    (ts.isPropertyAccessExpression(node.expression) ||
      ts.isElementAccessExpression(node.expression))
  ) {
    return tsResolvedFunctionTargets(
      node.expression.expression,
      seenBindings,
      useNode,
    );
  }
  return [];
}

function tsEagerCallbackMutatesCollection(call) {
  const member = tsCallMemberName(call.expression);
  if (!TS_COLLECTION_READ_CALLS.has(member)) return false;
  const parameterIndex = member === "reduce" || member === "reduceright"
    ? 3
    : 2;
  for (const argument of call.arguments) {
    for (const callback of tsResolvedFunctionTargets(argument)) {
      if (!callback.body) continue;
      const parameter = callback.parameters[parameterIndex];
      if (parameter && tsNodeWritesBinding(callback.body, parameter)) return true;
    }
  }
  return false;
}

function tsStatementMayAffectOrigin(
  statement,
  provenance,
  origin,
  callStack = new Set(),
) {
  if (isTsFunctionLike(statement)) return false;
  const identity = tsOriginIdentity(origin);
  let unsafe = false;
  function visit(node) {
    if (unsafe) return;
    if (node !== statement && isTsFunctionLike(node)) return;
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.FirstAssignment &&
        operator <= ts.SyntaxKind.LastAssignment &&
        tsNodeReferencesOrigin(node.left, provenance, identity)
      ) {
        unsafe = true;
        return;
      }
    }
    if (
      (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
      (node.operator === ts.SyntaxKind.PlusPlusToken ||
        node.operator === ts.SyntaxKind.MinusMinusToken) &&
      tsNodeReferencesOrigin(node.operand, provenance, identity)
    ) {
      unsafe = true;
      return;
    }
    if (
      ts.isDeleteExpression(node) &&
      tsNodeReferencesOrigin(node.expression, provenance, identity)
    ) {
      unsafe = true;
      return;
    }
    if (ts.isCallExpression(node)) {
      const member = tsCallMemberName(node.expression);
      const receiver = ts.isPropertyAccessExpression(node.expression) ||
          ts.isElementAccessExpression(node.expression)
        ? node.expression.expression
        : null;
      const relevantReceiver = receiver &&
        tsNodeReferencesOrigin(receiver, provenance, identity);
      if (
        relevantReceiver &&
        !new Set([...TS_COLLECTION_READ_CALLS, "slice"]).has(member)
      ) {
        unsafe = true;
        return;
      }
      if (relevantReceiver && tsEagerCallbackMutatesCollection(node)) {
        unsafe = true;
        return;
      }
      if (!relevantReceiver && node.arguments.some((argument) =>
        tsNodeReferencesOrigin(argument, provenance, identity)
      )) {
        unsafe = true;
        return;
      }
      const invoked = tsResolvedFunctionTargets(node.expression);
      if (relevantReceiver && TS_COLLECTION_READ_CALLS.has(member)) {
        for (const argument of node.arguments) {
          invoked.push(...tsResolvedFunctionTargets(argument));
        }
      }
      for (const candidate of invoked) {
        if (!candidate.body || callStack.has(candidate)) continue;
        const nextStack = new Set(callStack);
        nextStack.add(candidate);
        if (tsStatementMayAffectOrigin(
          candidate.body,
          provenance,
          origin,
          nextStack,
        )) {
          unsafe = true;
          return;
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(statement);
  return unsafe;
}

function tsOriginStableUntil(origin, useNode, provenance) {
  const binding = origin.bindingDeclaration;
  if (!binding) return false;
  let declaration = binding;
  while (ts.isBindingElement(declaration)) {
    declaration = declaration.parent?.parent;
    if (!declaration) return false;
  }
  if (!ts.isVariableDeclaration(declaration)) return false;
  const queryStatement = tsStatementInBlock(declaration);
  const useStatement = tsStatementInBlock(useNode);
  if (
    !queryStatement ||
    !useStatement ||
    queryStatement.parent !== useStatement.parent
  ) return false;
  const statements = queryStatement.parent.statements;
  const queryIndex = statements.indexOf(queryStatement);
  const useIndex = statements.indexOf(useStatement);
  if (queryIndex < 0 || useIndex <= queryIndex) return false;
  for (let index = queryIndex + 1; index < useIndex; index += 1) {
    if (tsStatementMayAffectOrigin(statements[index], provenance, origin)) {
      return false;
    }
  }
  return true;
}

function tsReferencesRelevantOrigins(node, provenance, relevantIdentities) {
  return tsOriginsFor(node, provenance).some((origin) =>
    relevantIdentities.has(tsOriginIdentity(origin))
  );
}

function tsClaimStatementMayMutate(
  statement,
  provenance,
  relevantOrigins,
) {
  const relevantIdentities = new Set(relevantOrigins.map(tsOriginIdentity));
  let mutation = false;
  function visit(node) {
    if (mutation) return;
    if (node !== statement && isTsFunctionLike(node)) return;
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.FirstAssignment &&
        operator <= ts.SyntaxKind.LastAssignment &&
        tsReferencesRelevantOrigins(node.left, provenance, relevantIdentities)
      ) {
        mutation = true;
        return;
      }
    }
    if (
      (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
      (node.operator === ts.SyntaxKind.PlusPlusToken ||
        node.operator === ts.SyntaxKind.MinusMinusToken) &&
      tsReferencesRelevantOrigins(node.operand, provenance, relevantIdentities)
    ) {
      mutation = true;
      return;
    }
    if (
      ts.isDeleteExpression(node) &&
      tsReferencesRelevantOrigins(node.expression, provenance, relevantIdentities)
    ) {
      mutation = true;
      return;
    }
    if (ts.isCallExpression(node)) {
      const member = tsCallMemberName(node.expression);
      const receiver = ts.isPropertyAccessExpression(node.expression) ||
          ts.isElementAccessExpression(node.expression)
        ? node.expression.expression
        : null;
      const relevantReceiver = receiver && tsReferencesRelevantOrigins(
        receiver,
        provenance,
        relevantIdentities,
      );
      if (TS_COLLECTION_MUTATORS.has(member)) {
        mutation = true;
        return;
      }
      if (relevantReceiver && tsEagerCallbackMutatesCollection(node)) {
        mutation = true;
        return;
      }
      if (!relevantReceiver || !TS_COLLECTION_READ_CALLS.has(member)) {
        mutation = true;
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(statement);
  return mutation;
}

function tsGuardedBefore(node, provenance, relevantOrigins) {
  if (relevantOrigins.length !== 1) return false;
  const requiredIdentity = tsOriginIdentity(relevantOrigins[0]);
  const claimBindings = tsStableClaimBindings(
    node,
    provenance,
    relevantOrigins,
  );
  if (!claimBindings.has(requiredIdentity)) return false;

  let statement = node;
  while (statement.parent && !ts.isBlock(statement.parent)) {
    if (isTsFunctionLike(statement.parent)) return false;
    statement = statement.parent;
  }
  if (!statement.parent || !ts.isBlock(statement.parent)) return false;
  if (tsClaimStatementMayMutate(statement, provenance, relevantOrigins)) {
    return false;
  }
  const siblings = statement.parent.statements;
  const index = siblings.findIndex((candidate) => candidate === statement);
  if (index <= 0) return false;
  const guard = siblings[index - 1];
  if (
    !ts.isIfStatement(guard) ||
    guard.elseStatement ||
    !tsGuardEscapeKind(guard.thenStatement) ||
    !tsGuardIsOutsideTry(guard)
  ) return false;
  return tsGuardedOriginIdentities(
    guard.expression,
    guard,
    provenance,
    claimBindings,
  ).includes(requiredIdentity);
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

function tsManualAggregateWrites(
  node,
  provenance,
  originsFor = (expression) => tsOriginsFor(expression, provenance),
) {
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
      collectWrites(current.statement, originsFor(current));
      return;
    }
    if (
      ts.isCallExpression(current) &&
      ts.isPropertyAccessExpression(current.expression) &&
      current.expression.name.text.toLowerCase() === "foreach" &&
      tsReferencesProvenance(current.expression.expression, provenance)
    ) {
      const origins = originsFor(current);
      for (const argument of current.arguments) collectWrites(argument, origins);
    }
  });
  return writes;
}

function tsUnwrappedSingleStatement(statement) {
  if (!ts.isBlock(statement) || statement.statements.length !== 1) {
    return statement;
  }
  return statement.statements[0];
}

function tsBreakTarget(statement) {
  if (statement.label) {
    let labeled = statement.parent;
    while (labeled && !isTsFunctionLike(labeled)) {
      if (
        ts.isLabeledStatement(labeled) &&
        labeled.label.text === statement.label.text
      ) return labeled;
      labeled = labeled.parent;
    }
    return null;
  }
  let current = statement.parent;
  while (current && !isTsFunctionLike(current)) {
    if (
      ts.isForStatement(current) ||
      ts.isForInStatement(current) ||
      ts.isForOfStatement(current) ||
      ts.isWhileStatement(current) ||
      ts.isDoStatement(current) ||
      ts.isSwitchStatement(current)
    ) return current;
    current = current.parent;
  }
  return null;
}

function tsContinueTarget(statement) {
  if (statement.label) {
    let labeled = statement.parent;
    while (labeled && !isTsFunctionLike(labeled)) {
      if (
        ts.isLabeledStatement(labeled) &&
        labeled.label.text === statement.label.text
      ) {
        const target = labeled.statement;
        return ts.isForStatement(target) ||
            ts.isForInStatement(target) ||
            ts.isForOfStatement(target) ||
            ts.isWhileStatement(target) ||
            ts.isDoStatement(target)
          ? target
          : null;
      }
      labeled = labeled.parent;
    }
    return null;
  }
  let current = statement.parent;
  while (current && !isTsFunctionLike(current)) {
    if (
      ts.isForStatement(current) ||
      ts.isForInStatement(current) ||
      ts.isForOfStatement(current) ||
      ts.isWhileStatement(current) ||
      ts.isDoStatement(current)
    ) return current;
    current = current.parent;
  }
  return null;
}

function tsJumpEscapesLoop(target, loop) {
  return Boolean(
    target &&
    (target === loop ||
      (target.pos <= loop.pos && loop.end <= target.end)),
  );
}

function tsPagerExitPredicate(expression, pageName, cap, provenance, origin) {
  const condition = unwrapTs(expression);
  if (
    ts.isPrefixUnaryExpression(condition) &&
    condition.operator === ts.SyntaxKind.ExclamationToken
  ) {
    const binding = tsDirectLengthBinding(condition.operand, provenance);
    return Boolean(
      binding?.name === pageName &&
      binding.origins.some((candidate) =>
        tsOriginIdentity(candidate) === tsOriginIdentity(origin)
      )
    ) ? "empty" : "";
  }
  if (!ts.isBinaryExpression(condition)) return "";
  const binding = tsDirectLengthBinding(condition.left, provenance);
  if (
    binding?.name !== pageName ||
    !binding.origins.some((candidate) =>
      tsOriginIdentity(candidate) === tsOriginIdentity(origin)
    )
  ) return "";
  const threshold = tsStaticInteger(condition.right, condition.getSourceFile());
  if (threshold == null) return "";
  if (condition.operatorToken.kind === ts.SyntaxKind.LessThanToken) {
    return threshold === cap ? "short" : "";
  }
  return (
    threshold === 0 &&
    (condition.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken ||
      condition.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken)
  ) ? "empty" : "";
}

function tsPaginationBindings(origin) {
  const bindings = [];
  const seen = new Set();
  const addExpression = (expression, mode) => {
    for (const identifier of tsExpressionIdentifierNodes(expression)) {
      const bindingDeclaration = tsLexicalBinding(identifier);
      const key = `${identifier.text}:${bindingDeclaration?.pos ?? ""}:${mode}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bindings.push({
        name: identifier.text,
        mode,
        bindingDeclaration,
      });
    }
  };
  const paginationMode = (name) => name === "page"
    ? "page"
    : name === "skip" || name === "offset" || name === "from"
      ? "offset"
      : ["after", "cursor", "gt", "gte"].includes(name)
        ? "keyset"
        : "";
  function visitSpread(expression) {
    const node = unwrapTs(expression);
    if (ts.isConditionalExpression(node)) {
      visitSpread(node.whenTrue);
      visitSpread(node.whenFalse);
      return;
    }
    if (
      ts.isBinaryExpression(node) &&
      [
        ts.SyntaxKind.AmpersandAmpersandToken,
        ts.SyntaxKind.BarBarToken,
        ts.SyntaxKind.QuestionQuestionToken,
      ].includes(node.operatorToken.kind)
    ) {
      visitSpread(node.left);
      visitSpread(node.right);
      return;
    }
    if (
      ts.isCallExpression(node) &&
      /^(?:createdat)?cursorargs$/i.test(
        tsCallMemberName(node.expression) || node.expression.getText(),
      )
    ) {
      for (const argument of node.arguments) addExpression(argument, "keyset");
      return;
    }
    const resolved = tsConstObjectExpression(node);
    if (resolved) visitOptions(resolved.node, false);
  }
  function visitOptions(options, allowContainers = true) {
    for (const property of options.properties) {
      if (ts.isSpreadAssignment(property)) {
        visitSpread(property.expression);
        continue;
      }
      const name = toSnake(tsResolvedPropertyName(property.name));
      const value = tsPropertyValue(property);
      if (!name || !value) continue;
      const mode = paginationMode(name);
      if (mode) {
        addExpression(value, mode);
        continue;
      }
      if (allowContainers && REQUEST_CAP_CONTAINERS.has(name)) {
        const nested = tsConstObjectExpression(value);
        if (nested) visitOptions(nested.node, false);
      }
    }
  }
  const root = unwrapTs(origin.bindingNode ?? origin.node);
  if (!root) return bindings;
  function visit(node) {
    if (node !== root && isTsFunctionLike(node)) return;
    if (ts.isCallExpression(node)) {
      const member = tsCallMemberName(node.expression);
      if (member === "range" && node.arguments[0]) {
        addExpression(node.arguments[0], "offset");
      } else if (
        (member === "gt" || member === "gte") &&
        tsStaticString(node.arguments[0]) === "id" &&
        node.arguments[1]
      ) {
        addExpression(node.arguments[1], "keyset");
      }
      if (
        /^(?:createdat)?cursorargs$/i.test(
          member || node.expression.getText(),
        )
      ) {
        for (const argument of node.arguments) addExpression(argument, "keyset");
      }
      if (node === origin.node || member === "findmany") {
        for (const argument of node.arguments) {
          const options = tsConstObjectExpression(argument);
          if (options) visitOptions(options.node);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  return bindings;
}

const TS_PAGINATION_FIELDS = new Set([
  "after",
  "cursor",
  "from",
  "offset",
  "page",
  "skip",
]);

function tsExactBindingReference(expression, bindingDeclaration) {
  const node = unwrapTs(expression);
  return ts.isIdentifier(node) &&
    tsSameBinding(tsLexicalBinding(node), bindingDeclaration);
}

function tsTrustedCursorHelperCall(call, bindingDeclaration) {
  if (
    !ts.isCallExpression(call) ||
    tsCallMemberName(call.expression) ||
    call.expression.getText() !== "createdAtCursorArgs" ||
    call.arguments.length !== 1 ||
    !tsExactBindingReference(call.arguments[0], bindingDeclaration)
  ) return false;
  return call.getSourceFile().statements.some((statement) => {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteralLike(statement.moduleSpecifier) ||
      !statement.moduleSpecifier.text.endsWith(
        "/common/keyset-pagination.helper",
      )
    ) return false;
    const bindings = statement.importClause?.namedBindings;
    return Boolean(
      bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.some((element) =>
        (element.propertyName?.text ?? element.name.text) ===
          "createdAtCursorArgs" &&
        element.name.text === "createdAtCursorArgs"
      ),
    );
  });
}

function tsPaginationStateSignature(state) {
  return [
    state.unsafe ? "unsafe" : "safe",
    state.helper ? "helper" : "",
    ...[...TS_PAGINATION_FIELDS].map((name) =>
      `${name}:${state[name]?.getText?.() ?? ""}`
    ),
  ].join("|");
}

function tsApplyPaginationObject(states, object, bindingDeclaration) {
  let currentStates = states;
  for (const property of object.properties) {
    if (ts.isSpreadAssignment(property)) {
      currentStates = currentStates.flatMap((state) =>
        tsApplyPaginationSpread(state, property.expression, bindingDeclaration)
      );
      continue;
    }
    const name = toSnake(tsResolvedPropertyName(property.name));
    if (!name && ts.isComputedPropertyName(property.name)) {
      currentStates = currentStates.map((state) => ({
        ...state,
        unsafe: true,
      }));
      continue;
    }
    if (!TS_PAGINATION_FIELDS.has(name)) continue;
    const value = tsPropertyValue(property);
    if (!value) {
      currentStates = currentStates.map((state) => ({
        ...state,
        unsafe: true,
      }));
      continue;
    }
    currentStates = currentStates.map((state) => ({
      ...state,
      [name]: value,
    }));
  }
  return currentStates;
}

function tsApplyPaginationSpread(state, expression, bindingDeclaration) {
  const node = unwrapTs(expression);
  if (ts.isConditionalExpression(node)) {
    const before = tsPaginationStateSignature(state);
    const whenTrue = tsApplyPaginationSpread(
      { ...state },
      node.whenTrue,
      bindingDeclaration,
    );
    const whenFalse = tsApplyPaginationSpread(
      { ...state },
      node.whenFalse,
      bindingDeclaration,
    );
    const trueChanges = whenTrue.map(
      (candidate) => tsPaginationStateSignature(candidate) !== before,
    );
    const falseChanges = whenFalse.map(
      (candidate) => tsPaginationStateSignature(candidate) !== before,
    );
    const changesPagination = [...trueChanges, ...falseChanges].some(Boolean);
    const canonicalPolarity =
      tsExactBindingReference(node.condition, bindingDeclaration) &&
      trueChanges.length > 0 &&
      trueChanges.every(Boolean) &&
      falseChanges.every((changed) => !changed);
    if (changesPagination && !canonicalPolarity) {
      return [...whenTrue, ...whenFalse].map((candidate) => ({
        ...candidate,
        unsafe: true,
      }));
    }
    return [...whenTrue, ...whenFalse];
  }
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  ) {
    const applied = tsApplyPaginationSpread(
      { ...state },
      node.right,
      bindingDeclaration,
    );
    return tsExactBindingReference(node.left, bindingDeclaration)
      ? [{ ...state }, ...applied]
      : applied.map((candidate) => ({ ...candidate, unsafe: true }));
  }
  if (tsTrustedCursorHelperCall(node, bindingDeclaration)) {
    return [{ ...state, helper: true }];
  }
  const object = tsConstObjectExpression(node);
  if (!object || object.indirect) return [{ ...state, unsafe: true }];
  return tsApplyPaginationObject([{ ...state }], object.node, bindingDeclaration);
}

function tsPaginationStates(expression, bindingDeclaration) {
  const object = tsConstObjectExpression(expression);
  if (!object) return [{ unsafe: true }];
  return tsApplyPaginationObject([{}], object.node, bindingDeclaration);
}

function tsPagerOptionExpressions(origin) {
  if (!ts.isCallExpression(origin.node)) return [];
  const expressions = [origin.capOptions].filter(Boolean);
  return [...new Set(expressions)];
}

function tsExactCursorValue(expression, bindingDeclaration) {
  const cursor = tsConstObjectExpression(expression);
  if (!cursor || cursor.node.properties.length !== 1) return false;
  const [property] = cursor.node.properties;
  const value = tsPropertyValue(property);
  return Boolean(
    value &&
    toSnake(tsResolvedPropertyName(property.name)) === "id" &&
    tsExactBindingReference(value, bindingDeclaration),
  );
}

function tsPrismaKeysetStateIsValid(state, bindingDeclaration) {
  if (state.unsafe) return false;
  if (state.helper) {
    return !state.cursor && !state.skip;
  }
  if (!state.cursor && !state.skip) return true;
  return Boolean(
    state.cursor &&
    state.skip &&
    tsExactCursorValue(state.cursor, bindingDeclaration) &&
    tsStaticInteger(state.skip, state.skip.getSourceFile()) === 1,
  );
}

function tsGenericKeysetStateIsValid(state, bindingDeclaration) {
  if (state.unsafe || state.helper || state.skip) return false;
  const cursor = state.cursor ?? state.after;
  if (!cursor) return !state.cursor && !state.after;
  return tsExactBindingReference(cursor, bindingDeclaration);
}

function tsStatesProveMode(states, mode, bindingDeclaration) {
  if (!states.length || states.some((state) => state.unsafe)) return false;
  if (mode === "keyset") {
    const hasActive = states.some((state) =>
      state.helper || state.cursor || state.after
    );
    return hasActive && states.every((state) =>
      tsGenericKeysetStateIsValid(state, bindingDeclaration)
    );
  }
  const field = mode === "page" ? "page" : null;
  return states.some((state) => {
    const value = field
      ? state[field]
      : state.skip ?? state.offset ?? state.from;
    return value && tsExactBindingReference(value, bindingDeclaration);
  }) && states.every((state) => {
    const values = field
      ? [state[field]]
      : [state.skip, state.offset, state.from];
    const present = values.filter(Boolean);
    return !state.unsafe && present.length === 1 &&
      tsExactBindingReference(present[0], bindingDeclaration);
  });
}

function tsPagerRangeLinksOffset(root, bindingDeclaration, cap) {
  const range = tsQueryCallChain(root).find((call) =>
    tsCallMemberName(call.expression) === "range"
  );
  if (!range || range.arguments.length < 2) return false;
  if (!tsExactBindingReference(range.arguments[0], bindingDeclaration)) {
    return false;
  }
  const target = unwrapTs(range.arguments[0]);
  const end = tsAffineInteger(
    range.arguments[1],
    target.text,
    range.getSourceFile(),
  );
  return end?.coefficient === 1 && end.constant === cap - 1;
}

function tsPagerChainLinksKeyset(root, bindingDeclaration) {
  const direction = tsPostgrestOrderDirection(root);
  if (!direction) return false;
  const expectedComparator = direction === "asc" ? "gt" : "lt";
  const comparisons = tsQueryCallChain(root).filter((call) => {
    const member = tsCallMemberName(call.expression);
    return (member === "gt" || member === "lt" ||
      member === "gte" || member === "lte") &&
      tsStaticString(call.arguments[0]) === "id";
  });
  return comparisons.length === 1 &&
    tsCallMemberName(comparisons[0].expression) === expectedComparator &&
    tsExactBindingReference(
      comparisons[0].arguments[1],
      bindingDeclaration,
    );
}

function tsPagerQueryLinksUpdate(origin, update, cap) {
  const bindingDeclaration = tsLexicalBinding(update.target);
  if (!bindingDeclaration) return false;
  const root = unwrapTs(origin.bindingNode ?? origin.node);
  if (!root) return false;
  if (update.mode === "offset" &&
    tsPagerRangeLinksOffset(root, bindingDeclaration, cap)) return true;
  if (update.mode === "keyset" &&
    tsPagerChainLinksKeyset(root, bindingDeclaration)) return true;
  const member = ts.isCallExpression(origin.node)
    ? tsCallMemberName(origin.node.expression)
    : "";
  for (const expression of tsPagerOptionExpressions(origin)) {
    const states = tsPaginationStates(expression, bindingDeclaration);
    if (member === "findmany" && update.mode === "keyset") {
      if (
        states.some((state) => state.helper || state.cursor) &&
        states.every((state) =>
          tsPrismaKeysetStateIsValid(state, bindingDeclaration)
        )
      ) return true;
      continue;
    }
    if (tsStatesProveMode(states, update.mode, bindingDeclaration)) return true;
  }
  return false;
}

function tsIdentifierRefersToBinding(identifier, bindingDeclaration) {
  return ts.isIdentifier(identifier) &&
    tsIdentifierIsValueReference(identifier) &&
    tsSameBinding(tsLexicalBinding(identifier), bindingDeclaration);
}

function tsPagerPageLength(expression, pageName, pageBinding) {
  const node = unwrapTs(expression);
  if (
    ts.isPropertyAccessExpression(node) &&
    node.name.text === "length"
  ) {
    const receiver = unwrapTs(node.expression);
    return ts.isIdentifier(receiver) &&
      receiver.text === pageName &&
      tsIdentifierRefersToBinding(receiver, pageBinding);
  }
  if (
    ts.isElementAccessExpression(node) &&
    tsStaticString(node.argumentExpression) === "length"
  ) {
    const receiver = unwrapTs(node.expression);
    return ts.isIdentifier(receiver) &&
      receiver.text === pageName &&
      tsIdentifierRefersToBinding(receiver, pageBinding);
  }
  return false;
}

function tsPagerLastRowElement(expression, pageName, pageBinding) {
  const node = unwrapTs(expression);
  if (!ts.isElementAccessExpression(node) || !node.argumentExpression) {
    return false;
  }
  const receiver = unwrapTs(node.expression);
  if (
    !ts.isIdentifier(receiver) ||
    receiver.text !== pageName ||
    !tsIdentifierRefersToBinding(receiver, pageBinding)
  ) return false;
  const index = unwrapTs(node.argumentExpression);
  return ts.isBinaryExpression(index) &&
    index.operatorToken.kind === ts.SyntaxKind.MinusToken &&
    tsPagerPageLength(index.left, pageName, pageBinding) &&
    tsStaticInteger(index.right, index.getSourceFile()) === 1;
}

function tsPagerLastRowId(expression, pageName, pageBinding) {
  const node = unwrapTs(expression);
  if (ts.isPropertyAccessExpression(node)) {
    return node.name.text === "id" &&
      tsPagerLastRowElement(node.expression, pageName, pageBinding);
  }
  if (ts.isElementAccessExpression(node)) {
    return tsStaticString(node.argumentExpression) === "id" &&
      tsPagerLastRowElement(node.expression, pageName, pageBinding);
  }
  return false;
}

function tsPagerLastRowReference(expression, pageName, pageBinding) {
  const node = unwrapTs(expression);
  if (tsPagerLastRowId(node, pageName, pageBinding)) return true;
  if (!ts.isObjectLiteralExpression(node) || node.properties.length !== 1) {
    return false;
  }
  const [property] = node.properties;
  return ts.isPropertyAssignment(property) &&
    toSnake(tsResolvedPropertyName(property.name)) === "id" &&
    tsPagerLastRowId(property.initializer, pageName, pageBinding);
}

function tsStaticOrderExpression(expression, seen = new Set()) {
  const node = unwrapTs(expression);
  if (ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node)) {
    return node;
  }
  return null;
}

function tsOrderObjectEndsWithUniqueId(object) {
  if (!object.properties.length) return false;
  if (object.properties.some((property) =>
    ts.isSpreadAssignment(property) ||
    (ts.isComputedPropertyName(property.name) &&
      !tsResolvedPropertyName(property.name))
  )) return false;
  const property = object.properties[object.properties.length - 1];
  const value = tsPropertyValue(property);
  if (!value || toSnake(tsResolvedPropertyName(property.name)) !== "id") {
    return false;
  }
  const direction = tsStaticString(value)?.toLowerCase();
  return direction === "asc" || direction === "desc";
}

function tsOrderExpressionEndsWithUniqueId(expression) {
  const order = tsStaticOrderExpression(expression);
  if (!order) return false;
  if (ts.isObjectLiteralExpression(order)) {
    return tsOrderObjectEndsWithUniqueId(order);
  }
  if (!order.elements.length || order.elements.some(ts.isSpreadElement)) {
    return false;
  }
  const tail = tsStaticOrderExpression(order.elements[order.elements.length - 1]);
  return Boolean(
    tail &&
    ts.isObjectLiteralExpression(tail) &&
    tsOrderObjectEndsWithUniqueId(tail),
  );
}

function tsCanonicalCursorSpreadCannotOverrideOrder(expression) {
  const node = unwrapTs(expression);
  if (ts.isConditionalExpression(node)) {
    return tsCanonicalCursorSpreadCannotOverrideOrder(node.whenTrue) &&
      tsCanonicalCursorSpreadCannotOverrideOrder(node.whenFalse);
  }
  return ts.isObjectLiteralExpression(node) && node.properties.length === 0 ||
    ts.isCallExpression(node) && /^(?:createdat)?cursorargs$/i.test(
      tsCallMemberName(node.expression) || node.expression.getText(),
    );
}

function tsOrderSuffixMayOverride(properties, index) {
  return properties.slice(index + 1).some((property) => {
    if (ts.isSpreadAssignment(property)) {
      return !tsCanonicalCursorSpreadCannotOverrideOrder(property.expression) &&
        tsSpreadMayOverride(property.expression, "order_by");
    }
    const name = tsResolvedPropertyName(property.name);
    return !name || toSnake(name) === "order_by";
  });
}

function tsOptionsHaveUniqueIdOrdering(options) {
  const candidates = [];
  options.properties.forEach((property, index) => {
    if (
      !ts.isPropertyAssignment(property) &&
      !ts.isShorthandPropertyAssignment(property)
    ) return;
    if (toSnake(tsResolvedPropertyName(property.name)) !== "order_by") return;
    candidates.push({ property, index });
  });
  if (candidates.length !== 1) return false;
  const [{ property, index }] = candidates;
  return !tsOrderSuffixMayOverride(options.properties, index) &&
    tsOrderExpressionEndsWithUniqueId(tsPropertyValue(property));
}

function tsOrderCallTargetsParent(call) {
  if (!call.arguments[1]) return true;
  const options = tsConstObjectExpression(call.arguments[1]);
  if (!options) return false;
  if (options.node.properties.some((property) =>
    ts.isSpreadAssignment(property) ||
    (ts.isComputedPropertyName(property.name) &&
      !tsResolvedPropertyName(property.name))
  )) return false;
  return !options.node.properties.some((property) => {
    const name = toSnake(tsResolvedPropertyName(property.name));
    return name === "referenced_table" || name === "foreign_table";
  });
}

function tsStaticBoolean(expression, seen = new Set()) {
  const node = unwrapTs(expression);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (!ts.isIdentifier(node)) return null;
  const binding = tsCanonicalBindingDeclaration(tsLexicalBinding(node));
  if (!binding || seen.has(binding)) return null;
  const initializer = tsLexicalConstInitializer(node);
  if (!initializer || initializer.getStart() >= node.getStart()) return null;
  const nextSeen = new Set(seen);
  nextSeen.add(binding);
  return tsStaticBoolean(initializer, nextSeen);
}

function tsPostgrestOrderDirection(root) {
  const orderCalls = tsQueryCallChain(root).filter((call) =>
    tsCallMemberName(call.expression) === "order"
  );
  if (!orderCalls.length) return "";
  const tail = orderCalls[0];
  if (
    tsStaticString(tail.arguments[0]) !== "id" ||
    !tsOrderCallTargetsParent(tail)
  ) return "";
  if (!tail.arguments[1]) return "asc";
  const options = tsConstObjectExpression(tail.arguments[1]);
  if (!options || options.indirect || options.node.properties.some((property) =>
    ts.isSpreadAssignment(property) ||
    ts.isComputedPropertyName(property.name)
  )) return "";
  const ascending = options.node.properties.filter((property) =>
    toSnake(tsResolvedPropertyName(property.name)) === "ascending"
  );
  if (!ascending.length) return "asc";
  if (ascending.length !== 1) return "";
  const value = tsPropertyValue(ascending[0]);
  const direction = value ? tsStaticBoolean(value) : null;
  return direction == null ? "" : direction ? "asc" : "desc";
}

function tsQueryCallChain(expression) {
  const calls = [];
  let node = unwrapTs(expression);
  while (ts.isCallExpression(node)) {
    calls.push(node);
    const callee = node.expression;
    if (
      !ts.isPropertyAccessExpression(callee) &&
      !ts.isElementAccessExpression(callee)
    ) break;
    node = unwrapTs(callee.expression);
  }
  return calls;
}

function tsPagerHasUniqueIdOrdering(origin) {
  const root = unwrapTs(origin.bindingNode ?? origin.node);
  if (!root) return false;
  let ordered = false;
  if (ts.isCallExpression(origin.node)) {
    const member = tsCallMemberName(origin.node.expression);
    if (member === "findmany" || origin.node === root) {
      const ownedOptions = [origin.capOptions].filter(Boolean);
      for (const options of new Set(ownedOptions)) {
        if (tsOptionsHaveUniqueIdOrdering(options)) {
          ordered = true;
        }
      }
    }
  }
  const orderCalls = tsQueryCallChain(root).filter((call) =>
    tsCallMemberName(call.expression) === "order"
  );
  if (orderCalls.length) {
    ordered = Boolean(tsPostgrestOrderDirection(root));
  }
  return ordered;
}

const TS_PAGER_READ_CALLS = new Set([
  ...TS_COLLECTION_READ_CALLS,
  "concat",
  "slice",
]);

const TS_EAGER_COLLECTION_CALLBACKS = new Set([
  "every",
  "filter",
  "find",
  "findindex",
  "flatmap",
  "foreach",
  "map",
  "reduce",
  "reduceright",
  "some",
]);

function tsRootValueIdentifier(expression) {
  let node = unwrapTs(expression);
  while (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) node = unwrapTs(node.expression);
  return ts.isIdentifier(node) ? node : null;
}

function tsBindingInSet(identifier, bindings) {
  if (!identifier) return false;
  const binding = tsLexicalBinding(identifier);
  return [...bindings].some((candidate) => tsSameBinding(candidate, binding));
}

function tsNodeReferencesBindings(node, bindings, skipFunctions = false) {
  let found = false;
  function visit(current) {
    if (found) return;
    if (skipFunctions && current !== node && isTsFunctionLike(current)) return;
    if (
      ts.isIdentifier(current) &&
      tsIdentifierIsValueReference(current) &&
      tsBindingInSet(current, bindings)
    ) {
      found = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return found;
}

function tsDirectBindingReference(expression, bindings) {
  const node = unwrapTs(expression);
  return ts.isIdentifier(node) && tsBindingInSet(node, bindings);
}

function tsPagerSafeSpreadArgument(argument, call, bindings) {
  if (!ts.isSpreadElement(argument) ||
    !tsDirectBindingReference(argument.expression, bindings)) return false;
  const member = tsCallMemberName(call.expression);
  const receiver = ts.isPropertyAccessExpression(call.expression) ||
      ts.isElementAccessExpression(call.expression)
    ? call.expression.expression
    : null;
  return member === "push" &&
    receiver &&
    !tsNodeReferencesBindings(receiver, bindings);
}

function tsAddPagerBinding(bindings, binding) {
  if (
    !binding ||
    [...bindings].some((candidate) => tsSameBinding(candidate, binding))
  ) return false;
  bindings.add(binding);
  return true;
}

function tsExpressionSelectsPagerElement(expression, collections) {
  const node = unwrapTs(expression);
  if (!ts.isElementAccessExpression(node)) return false;
  return tsBindingInSet(tsRootValueIdentifier(node.expression), collections);
}

function tsPagerPageBindings(loop, queryStatement, pageBinding) {
  const collections = new Set([pageBinding]);
  const elements = new Set();
  let unsafeAlias = false;
  const nodes = [];
  function collect(node) {
    if (node.end <= queryStatement.end) return;
    nodes.push(node);
    ts.forEachChild(node, collect);
  }
  collect(loop.statement);
  for (let pass = 0; pass <= nodes.length; pass += 1) {
    let changed = false;
    for (const node of nodes) {
      if (
        ts.isVariableDeclaration(node) &&
        node.initializer
      ) {
        if (
          (ts.isArrayBindingPattern(node.name) ||
            ts.isArrayLiteralExpression(node.name)) &&
          tsDirectBindingReference(node.initializer, collections)
        ) {
          for (const entry of tsArrayPatternEntries(node.name)) {
            const target = unwrapTs(entry.target);
            if (!ts.isIdentifier(target)) {
              unsafeAlias = true;
              continue;
            }
            changed = tsAddPagerBinding(
              elements,
              tsTargetBindingDeclaration(target),
            ) || changed;
          }
        } else if (
          ts.isIdentifier(node.name) &&
          tsDirectBindingReference(node.initializer, collections)
        ) {
          changed = tsAddPagerBinding(collections, node) || changed;
        } else if (
          ts.isIdentifier(node.name) &&
          tsExpressionSelectsPagerElement(node.initializer, collections)
        ) {
          changed = tsAddPagerBinding(elements, node) || changed;
        }
      } else if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      ) {
        if (
          ts.isArrayLiteralExpression(unwrapTs(node.left)) &&
          tsDirectBindingReference(node.right, collections)
        ) {
          for (const entry of tsArrayPatternEntries(unwrapTs(node.left))) {
            const target = unwrapTs(entry.target);
            if (!ts.isIdentifier(target)) {
              unsafeAlias = true;
              continue;
            }
            changed = tsAddPagerBinding(
              elements,
              tsLexicalBinding(target),
            ) || changed;
          }
          continue;
        }
        const target = tsLexicalBinding(tsRootValueIdentifier(node.left));
        if (tsDirectBindingReference(node.right, collections)) {
          changed = tsAddPagerBinding(collections, target) || changed;
        } else if (tsExpressionSelectsPagerElement(node.right, collections)) {
          changed = tsAddPagerBinding(elements, target) || changed;
        } else if (
          (ts.isObjectLiteralExpression(unwrapTs(node.right)) ||
            ts.isArrayLiteralExpression(unwrapTs(node.right))) &&
          (tsNodeReferencesBindings(node.right, collections) ||
            tsNodeReferencesBindings(node.right, elements))
        ) {
          unsafeAlias = true;
        }
      } else if (
        ts.isForOfStatement(node) &&
        tsDirectBindingReference(node.expression, collections) &&
        ts.isVariableDeclarationList(node.initializer) &&
        node.initializer.declarations.length === 1
      ) {
        changed = tsAddPagerBinding(
          elements,
          node.initializer.declarations[0],
        ) || changed;
      } else if (
        ts.isCallExpression(node) &&
        (ts.isPropertyAccessExpression(node.expression) ||
          ts.isElementAccessExpression(node.expression)) &&
        tsDirectBindingReference(node.expression.expression, collections)
      ) {
        const member = tsCallMemberName(node.expression);
        if (!TS_EAGER_COLLECTION_CALLBACKS.has(member)) continue;
        const elementIndex = member === "reduce" || member === "reduceright"
          ? 1
          : 0;
        const collectionIndex = member === "reduce" || member === "reduceright"
          ? 3
          : 2;
        for (const argument of node.arguments) {
          for (const callback of tsResolvedFunctionTargets(argument)) {
            changed = tsAddPagerBinding(
              elements,
              callback.parameters[elementIndex],
            ) || changed;
            changed = tsAddPagerBinding(
              collections,
              callback.parameters[collectionIndex],
            ) || changed;
          }
        }
      }
    }
    if (!changed) break;
  }
  return { collections, elements, unsafeAlias };
}

const TS_PAGER_PURE_CALLS = new Set([
  "bigint",
  "boolean",
  "number",
  "string",
]);

function tsPagerPageIsStable(loop, queryStatement, pageBinding) {
  const { collections, elements, unsafeAlias } = tsPagerPageBindings(
    loop,
    queryStatement,
    pageBinding,
  );
  if (unsafeAlias) return false;
  let unsafe = false;
  function visit(
    node,
    executionRoot = loop.statement,
    callStack = new Set(),
    enforcePosition = true,
  ) {
    if (unsafe || (enforcePosition && node.end <= queryStatement.end)) return;
    if (node !== executionRoot && isTsFunctionLike(node)) return;
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      !isTsFunctionLike(unwrapTs(node.initializer)) &&
      tsNodeReferencesBindings(node.initializer, collections) &&
      !tsDirectBindingReference(node.initializer, collections) &&
      !tsExpressionSelectsPagerElement(node.initializer, collections)
    ) {
      const root = tsRootValueIdentifier(node.initializer);
      if (
        !root ||
        !tsPagerPageLength(
          node.initializer,
          root.text,
          tsLexicalBinding(root),
        )
      ) {
        unsafe = true;
        return;
      }
    }
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.FirstAssignment &&
        operator <= ts.SyntaxKind.LastAssignment &&
        (tsBindingInSet(tsRootValueIdentifier(node.left), collections) ||
          tsBindingInSet(tsRootValueIdentifier(node.left), elements))
      ) {
        unsafe = true;
        return;
      }
    }
    if (
      (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
      (node.operator === ts.SyntaxKind.PlusPlusToken ||
        node.operator === ts.SyntaxKind.MinusMinusToken) &&
      (tsBindingInSet(tsRootValueIdentifier(node.operand), collections) ||
        tsBindingInSet(tsRootValueIdentifier(node.operand), elements))
    ) {
      unsafe = true;
      return;
    }
    if (
      ts.isDeleteExpression(node) &&
      (tsBindingInSet(tsRootValueIdentifier(node.expression), collections) ||
        tsBindingInSet(tsRootValueIdentifier(node.expression), elements))
    ) {
      unsafe = true;
      return;
    }
    if (
      ts.isReturnStatement(node) &&
      node.expression &&
      (tsNodeReferencesBindings(node.expression, collections) ||
        tsNodeReferencesBindings(node.expression, elements))
    ) {
      unsafe = true;
      return;
    }
    if (ts.isCallExpression(node)) {
      const member = tsCallMemberName(node.expression);
      const receiver = ts.isPropertyAccessExpression(node.expression) ||
          ts.isElementAccessExpression(node.expression)
        ? node.expression.expression
        : null;
      const receiverUsesPage = receiver &&
        tsNodeReferencesBindings(receiver, collections);
      const receiverIsDirectPage = receiver &&
        tsDirectBindingReference(receiver, collections);
      const receiverUsesElement = receiver &&
        tsNodeReferencesBindings(receiver, elements);
      if (
        receiverUsesElement ||
        (receiverUsesPage &&
          (!receiverIsDirectPage || !TS_PAGER_READ_CALLS.has(member)))
      ) {
        unsafe = true;
        return;
      }
      if (
        receiverIsDirectPage &&
        TS_EAGER_COLLECTION_CALLBACKS.has(member)
      ) {
        for (const argument of node.arguments) {
          const callback = unwrapTs(argument);
          if (!ts.isFunctionExpression(callback)) continue;
          let usesArguments = false;
          function inspectArguments(current) {
            if (usesArguments ||
              (current !== callback && isTsFunctionLike(current))) return;
            if (ts.isIdentifier(current) && current.text === "arguments") {
              usesArguments = true;
              return;
            }
            ts.forEachChild(current, inspectArguments);
          }
          inspectArguments(callback.body);
          if (usesArguments) {
            unsafe = true;
            return;
          }
        }
      }
      for (const argument of node.arguments) {
        if (tsPagerSafeSpreadArgument(argument, node, collections)) continue;
        if (isTsFunctionLike(argument)) {
          if (
            !receiverUsesPage &&
            (tsNodeReferencesBindings(argument, collections) ||
              tsNodeReferencesBindings(argument, elements))
          ) {
            unsafe = true;
            return;
          }
          continue;
        }
        const calleeName = ts.isIdentifier(node.expression)
          ? node.expression.text.toLowerCase()
          : "";
        if (
          tsNodeReferencesBindings(argument, elements) &&
          !TS_PAGER_PURE_CALLS.has(calleeName)
        ) {
          unsafe = true;
          return;
        }
        if (tsNodeReferencesBindings(argument, collections)) {
          const root = tsRootValueIdentifier(argument);
          if (
            !root ||
            !tsPagerPageLength(
              argument,
              root.text,
              tsLexicalBinding(root),
            )
          ) {
            unsafe = true;
            return;
          }
        }
        const root = tsRootValueIdentifier(argument);
        if (
          tsBindingInSet(root, collections) &&
          !tsPagerPageLength(argument, root.text, tsLexicalBinding(root))
        ) {
          unsafe = true;
          return;
        }
      }
      const invoked = tsResolvedFunctionTargets(node.expression);
      if (
        receiverIsDirectPage &&
        TS_EAGER_COLLECTION_CALLBACKS.has(member)
      ) {
        for (const argument of node.arguments) {
          invoked.push(...tsResolvedFunctionTargets(argument));
        }
      }
      for (const candidate of invoked) {
        if (!candidate.body || callStack.has(candidate)) continue;
        const nextStack = new Set(callStack);
        nextStack.add(candidate);
        visit(candidate.body, candidate.body, nextStack, false);
        if (unsafe) return;
      }
    }
    if (
      ts.isNewExpression(node) &&
      node.arguments?.some((argument) =>
        tsNodeReferencesBindings(argument, collections) ||
        tsNodeReferencesBindings(argument, elements)
      )
    ) {
      unsafe = true;
      return;
    }
    ts.forEachChild(node, (child) =>
      visit(child, executionRoot, callStack, enforcePosition)
    );
  }
  visit(loop.statement);
  return !unsafe;
}

function tsPagerUpdate(expression, pageName, pageBinding, cap) {
  const update = unwrapTs(expression);
  if (
    (ts.isPrefixUnaryExpression(update) || ts.isPostfixUnaryExpression(update)) &&
    update.operator === ts.SyntaxKind.PlusPlusToken &&
    ts.isIdentifier(update.operand)
  ) return { name: update.operand.text, mode: "page", target: update.operand };
  if (!ts.isBinaryExpression(update) || !ts.isIdentifier(update.left)) return null;
  const name = update.left.text;
  if (update.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken) {
    return tsStaticInteger(update.right, update.getSourceFile()) === cap
      ? { name, mode: "offset", target: update.left }
      : null;
  }
  if (update.operatorToken.kind !== ts.SyntaxKind.EqualsToken) return null;
  const affine = tsAffineInteger(update.right, name, update.getSourceFile());
  if (affine?.coefficient === 1 && affine.constant === cap) {
    return { name, mode: "offset", target: update.left };
  }
  return tsPagerLastRowReference(update.right, pageName, pageBinding)
    ? { name, mode: "keyset", target: update.left }
    : null;
}

function tsNullishPagerStart(expression) {
  if (!expression) return true;
  const node = unwrapTs(expression);
  return node.kind === ts.SyntaxKind.NullKeyword ||
    ts.isIdentifier(node) && node.text === "undefined" ||
    ts.isVoidExpression(node);
}

function tsPagerStateStartsAtBeginning(loop, update) {
  const binding = tsCanonicalBindingDeclaration(tsLexicalBinding(update.target));
  if (!binding || !ts.isVariableDeclaration(binding)) return false;
  if (tsContainingScope(binding) !== tsContainingScope(loop)) return false;

  const declarationList = binding.parent;
  const inForInitializer = ts.isForStatement(loop) &&
    ts.isVariableDeclarationList(declarationList) &&
    loop.initializer === declarationList;
  if (!inForInitializer) {
    if (loop.pos <= binding.pos && binding.end <= loop.end) return false;
    const declarationStatement = tsStatementInBlock(binding);
    const loopStatement = tsStatementInBlock(loop);
    if (
      !declarationStatement ||
      !loopStatement ||
      declarationStatement.parent !== loopStatement.parent
    ) return false;
    const statements = declarationStatement.parent.statements;
    const declarationIndex = statements.indexOf(declarationStatement);
    const loopIndex = statements.indexOf(loopStatement);
    if (declarationIndex < 0 || loopIndex <= declarationIndex) return false;
    for (let index = declarationIndex + 1; index < loopIndex; index += 1) {
      if (tsExecutedNodeWritesBinding(statements[index], binding)) return false;
    }
  }

  if (update.mode === "offset") {
    return Boolean(
      binding.initializer &&
      tsStaticInteger(binding.initializer, binding.getSourceFile()) === 0,
    );
  }
  if (update.mode === "keyset") {
    return tsNullishPagerStart(binding.initializer);
  }
  return false;
}

function tsWriteTargetBindings(target, output = new Set()) {
  const node = unwrapTs(target);
  if (!node) return output;
  if (ts.isIdentifier(node)) {
    const binding = tsLexicalBinding(node);
    if (binding) output.add(binding);
    return output;
  }
  if (
    ts.isPropertyAccessExpression(node) ||
    ts.isElementAccessExpression(node)
  ) {
    const binding = tsLexicalBinding(tsRootValueIdentifier(node));
    if (binding) output.add(binding);
    return output;
  }
  if (ts.isObjectLiteralExpression(node)) {
    for (const property of node.properties) {
      if (ts.isShorthandPropertyAssignment(property)) {
        tsWriteTargetBindings(property.name, output);
      } else if (ts.isPropertyAssignment(property)) {
        tsWriteTargetBindings(property.initializer, output);
      } else if (ts.isSpreadAssignment(property)) {
        tsWriteTargetBindings(property.expression, output);
      }
    }
    return output;
  }
  if (ts.isArrayLiteralExpression(node)) {
    for (const element of node.elements) {
      if (ts.isSpreadElement(element)) {
        tsWriteTargetBindings(element.expression, output);
      } else tsWriteTargetBindings(element, output);
    }
  }
  return output;
}

function tsNodeWritesBinding(node, bindingDeclaration) {
  let writes = false;
  function visit(current) {
    if (writes) return;
    if (ts.isBinaryExpression(current)) {
      const operator = current.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.FirstAssignment &&
        operator <= ts.SyntaxKind.LastAssignment &&
        [...tsWriteTargetBindings(current.left)].some((binding) =>
          tsSameBinding(binding, bindingDeclaration)
        )
      ) {
        writes = true;
        return;
      }
    } else if (
      (ts.isPrefixUnaryExpression(current) ||
        ts.isPostfixUnaryExpression(current)) &&
      (current.operator === ts.SyntaxKind.PlusPlusToken ||
        current.operator === ts.SyntaxKind.MinusMinusToken) &&
      [...tsWriteTargetBindings(current.operand)].some((binding) =>
        tsSameBinding(binding, bindingDeclaration)
      )
    ) {
      writes = true;
      return;
    }
    if (
      ts.isCallExpression(current) &&
      (ts.isPropertyAccessExpression(current.expression) ||
        ts.isElementAccessExpression(current.expression)) &&
      TS_COLLECTION_MUTATORS.has(tsCallMemberName(current.expression)) &&
      tsBindingInSet(
        tsRootValueIdentifier(current.expression.expression),
        new Set([bindingDeclaration]),
      )
    ) {
      writes = true;
      return;
    }
    ts.forEachChild(current, visit);
  }
  visit(node);
  return writes;
}

function tsExecutedNodeWritesBinding(
  root,
  bindingDeclaration,
  callStack = new Set(),
) {
  let writes = false;
  function visit(node) {
    if (writes || (node !== root && isTsFunctionLike(node))) return;
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.FirstAssignment &&
        operator <= ts.SyntaxKind.LastAssignment &&
        [...tsWriteTargetBindings(node.left)].some((binding) =>
          tsSameBinding(binding, bindingDeclaration)
        )
      ) {
        writes = true;
        return;
      }
    } else if (
      (ts.isPrefixUnaryExpression(node) ||
        ts.isPostfixUnaryExpression(node)) &&
      (node.operator === ts.SyntaxKind.PlusPlusToken ||
        node.operator === ts.SyntaxKind.MinusMinusToken) &&
      [...tsWriteTargetBindings(node.operand)].some((binding) =>
        tsSameBinding(binding, bindingDeclaration)
      )
    ) {
      writes = true;
      return;
    }
    if (ts.isCallExpression(node)) {
      const invoked = tsResolvedFunctionTargets(node.expression);
      if (TS_EAGER_COLLECTION_CALLBACKS.has(tsCallMemberName(node.expression))) {
        for (const argument of node.arguments) {
          invoked.push(...tsResolvedFunctionTargets(argument));
        }
      }
      for (const candidate of invoked) {
        if (!candidate.body || callStack.has(candidate)) continue;
        const nextStack = new Set(callStack);
        nextStack.add(candidate);
        if (tsExecutedNodeWritesBinding(
          candidate.body,
          bindingDeclaration,
          nextStack,
        )) {
          writes = true;
          return;
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(root);
  return writes;
}

function tsInvokedFunctionWritesBinding(call, bindingDeclaration) {
  const invoked = tsResolvedFunctionTargets(call.expression);
  if (TS_EAGER_COLLECTION_CALLBACKS.has(tsCallMemberName(call.expression))) {
    for (const argument of call.arguments) {
      invoked.push(...tsResolvedFunctionTargets(argument));
    }
  }
  return invoked.some((candidate) =>
    candidate.body && tsExecutedNodeWritesBinding(
      candidate.body,
      bindingDeclaration,
      new Set([candidate]),
    )
  );
}

function tsOriginIsExhaustedPager(origin, useNode, provenance) {
  if (origin.associationSafe === false) return false;
  const cap = tsCapBoundValue(origin);
  if (cap == null || cap < 1) return false;
  const identity = tsOriginIdentity(origin);
  let pageName = "";
  let declaration = null;
  let pageBinding = null;
  for (const [name, origins] of provenance) {
    const matchingOrigin = origins.find(
      (candidate) => tsOriginIdentity(candidate) === identity,
    );
    if (!matchingOrigin) {
      continue;
    }
    const candidate = tsStableDirectOriginBinding(name, useNode, matchingOrigin);
    if (candidate) {
      if (declaration) return false;
      pageName = name;
      declaration = candidate;
      pageBinding = matchingOrigin.bindingDeclaration ?? candidate;
    }
  }
  if (!declaration || !pageName || !pageBinding) return false;

  let loop = (origin.bindingNode ?? origin.node).parent;
  while (loop && !isTsFunctionLike(loop)) {
    if (ts.isForStatement(loop) || ts.isWhileStatement(loop)) break;
    loop = loop.parent;
  }
  if (!loop || isTsFunctionLike(loop) || !ts.isBlock(loop.statement)) return false;
  const infinite = ts.isForStatement(loop)
    ? !loop.condition || loop.condition.kind === ts.SyntaxKind.TrueKeyword
    : loop.expression.kind === ts.SyntaxKind.TrueKeyword;
  if (!infinite || useNode.pos < loop.pos || useNode.end > loop.end) return false;
  let ancestor = loop.parent;
  while (ancestor && !isTsFunctionLike(ancestor)) {
    if (ts.isTryStatement(ancestor)) return false;
    ancestor = ancestor.parent;
  }

  const queryStatement = tsStatementInBlock(declaration);
  const useStatement = tsStatementInBlock(useNode);
  if (
    !queryStatement ||
    !useStatement ||
    queryStatement.parent !== loop.statement ||
    useStatement.parent !== loop.statement
  ) return false;
  const statements = loop.statement.statements;
  const queryIndex = statements.indexOf(queryStatement);
  const useIndex = statements.indexOf(useStatement);
  if (queryIndex < 0 || useIndex <= queryIndex) return false;

  const acceptedTerminals = new Set();
  let completionAfterUse = false;
  let emptyCompletion = false;
  for (let index = 0; index < statements.length; index += 1) {
    const statement = statements[index];
    if (!ts.isIfStatement(statement) || statement.elseStatement) continue;
    const predicate = tsPagerExitPredicate(
      statement.expression,
      pageName,
      cap,
      provenance,
      origin,
    );
    if (!predicate || (index <= useIndex && predicate !== "empty")) continue;
    const terminal = tsUnwrappedSingleStatement(statement.thenStatement);
    const exitsLoop = ts.isBreakStatement(terminal) &&
      tsBreakTarget(terminal) === loop;
    if (!exitsLoop && !ts.isReturnStatement(terminal)) continue;
    acceptedTerminals.add(terminal);
    if (index > useIndex) completionAfterUse = true;
    if (predicate === "empty") emptyCompletion = true;
  }
  if (
    !acceptedTerminals.size ||
    (!completionAfterUse && !emptyCompletion)
  ) return false;

  let invalidExit = false;
  function inspectExits(node) {
    if (invalidExit || (node !== loop.statement && isTsFunctionLike(node))) return;
    if (
      ts.isBreakStatement(node) &&
      tsJumpEscapesLoop(tsBreakTarget(node), loop) &&
      !acceptedTerminals.has(node)
    ) invalidExit = true;
    else if (ts.isReturnStatement(node) && !acceptedTerminals.has(node)) {
      invalidExit = true;
    } else if (
      ts.isContinueStatement(node) &&
      tsJumpEscapesLoop(tsContinueTarget(node), loop)
    ) invalidExit = true;
    if (!invalidExit) ts.forEachChild(node, inspectExits);
  }
  inspectExits(loop.statement);
  if (invalidExit) return false;
  if (!tsPagerPageIsStable(loop, queryStatement, pageBinding)) return false;

  const updateCandidates = [];
  for (let index = queryIndex + 1; index < statements.length; index += 1) {
    const statement = statements[index];
    if (!ts.isExpressionStatement(statement)) continue;
    const update = tsPagerUpdate(
      statement.expression,
      pageName,
      pageBinding,
      cap,
    );
    if (update) updateCandidates.push(update);
  }
  if (ts.isForStatement(loop) && loop.incrementor) {
    const update = tsPagerUpdate(loop.incrementor, pageName, pageBinding, cap);
    if (update) updateCandidates.push(update);
  }
  const validUpdates = updateCandidates.filter((update) =>
    tsPagerQueryLinksUpdate(origin, update, cap)
  );
  if (validUpdates.length !== 1) return false;
  if (!tsPagerStateStartsAtBeginning(loop, validUpdates[0])) return false;
  if (!tsPagerHasUniqueIdOrdering(origin)) return false;

  let writes = 0;
  const paginationBinding = tsLexicalBinding(validUpdates[0].target);
  function countWrites(node) {
    if (node !== loop && isTsFunctionLike(node)) return;
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      if (
        operator >= ts.SyntaxKind.FirstAssignment &&
        operator <= ts.SyntaxKind.LastAssignment &&
        [...tsWriteTargetBindings(node.left)].some((binding) =>
          tsSameBinding(binding, paginationBinding)
        )
      ) writes += 1;
    } else if (
      (ts.isPrefixUnaryExpression(node) ||
        ts.isPostfixUnaryExpression(node)) &&
      (node.operator === ts.SyntaxKind.PlusPlusToken ||
        node.operator === ts.SyntaxKind.MinusMinusToken) &&
      [...tsWriteTargetBindings(node.operand)].some((binding) =>
        tsSameBinding(binding, paginationBinding)
      )
    ) writes += 1;
    else if (
      ts.isCallExpression(node) &&
      tsInvokedFunctionWritesBinding(node, paginationBinding)
    ) writes += 1;
    ts.forEachChild(node, countWrites);
  }
  countWrites(loop);
  return writes === 1;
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
  const discoveredCapSites = new Set();
  function collectCapSites(node) {
    if (ts.isCallExpression(node)) {
      const evidence = tsCapEvidence(node, sourceFile);
      if (evidence) discoveredCapSites.add(tsOriginIdentity(evidence));
      for (const relationEvidence of tsRelationCapEvidence(node, sourceFile)) {
        discoveredCapSites.add(tsOriginIdentity(relationEvidence));
      }
    }
    ts.forEachChild(node, collectCapSites);
  }
  collectCapSites(sourceFile);
  const scopes = collectTsScopes(sourceFile);
  const provenanceByScope = new Map();
  const relationProvenanceByScope = new Map();

  for (const scope of scopes) {
    let parentScope = scope.parent;
    while (
      parentScope &&
      !isTsFunctionLike(parentScope) &&
      !ts.isSourceFile(parentScope)
    ) parentScope = parentScope.parent;
    const provenance = new Map(
      [...(provenanceByScope.get(parentScope) ?? new Map())].map(
        ([name, origins]) => [name, [...origins]],
      ),
    );
    const relationProvenance = new Map(
      [...(relationProvenanceByScope.get(parentScope) ?? new Map())].map(
        ([name, origins]) => [name, [...origins]],
      ),
    );
    const declarations = [];
    const assignments = [];
    walkTsScope(scope, (node) => {
      if (
        (ts.isVariableDeclaration(node) || ts.isParameter(node)) &&
        node.initializer
      ) declarations.push(node);
      if (
        ts.isBinaryExpression(node) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      ) assignments.push(node);
    });

    for (const declaration of declarations) {
      const evidence = tsCapEvidence(declaration.initializer, sourceFile);
      if (evidence) {
        for (const binding of tsCapBindings(
          declaration,
          evidence,
          declaration.initializer,
        )) {
          tsSetBindingOrigins(
            provenance,
            binding.name,
            binding.bindingDeclaration,
            [{
              ...evidence,
              sourceFile,
              bindingDeclaration: binding.bindingDeclaration,
            }],
          );
        }
      }
      for (const relationEvidence of tsRelationCapEvidence(
        declaration.initializer,
        sourceFile,
      )) {
        for (const binding of tsCapBindings(
          declaration,
          relationEvidence,
          declaration.initializer,
        )) {
          tsSetBindingOrigins(
            relationProvenance,
            binding.name,
            binding.bindingDeclaration,
            [{
              ...relationEvidence,
              sourceFile,
              bindingDeclaration: binding.bindingDeclaration,
            }],
            true,
          );
        }
      }
    }
    for (const assignment of assignments) {
      const evidence = tsCapEvidence(assignment.right, sourceFile);
      if (evidence) {
        if (ts.isIdentifier(assignment.left)) {
          const bindingDeclaration = tsLexicalBinding(assignment.left);
          tsSetBindingOrigins(
            provenance,
            assignment.left.text,
            bindingDeclaration,
            [{ ...evidence, sourceFile, bindingDeclaration }],
          );
        } else {
          tsSetLocationOrigins(
            provenance,
            tsTargetLocationKey(assignment.left),
            [{ ...evidence, sourceFile, bindingDeclaration: null }],
          );
        }
      }
      for (const relationEvidence of tsRelationCapEvidence(
        assignment.right,
        sourceFile,
      )) {
        if (ts.isIdentifier(assignment.left)) {
          const bindingDeclaration = tsLexicalBinding(assignment.left);
          tsSetBindingOrigins(
            relationProvenance,
            assignment.left.text,
            bindingDeclaration,
            [{
              ...relationEvidence,
              sourceFile,
              bindingDeclaration,
            }],
            true,
          );
        } else {
          tsSetLocationOrigins(
            relationProvenance,
            tsTargetLocationKey(assignment.left),
            [{
              ...relationEvidence,
              sourceFile,
              bindingDeclaration: null,
            }],
            true,
          );
        }
      }
    }

    const propagationLimit = declarations.length + assignments.length + 1;
    for (let pass = 0; pass < propagationLimit; pass += 1) {
      let changed = false;
      for (const declaration of declarations) {
        changed = tsProjectPatternAliases(
          declaration.name,
          declaration.initializer,
          provenance,
        ) || changed;
        if (
          !ts.isIdentifier(declaration.name) ||
          tsHasBindingOrigins(provenance, declaration.name.text, declaration)
        ) {
          continue;
        }
        if (tsIsCollectionAlias(declaration.initializer, provenance)) {
          const origins = tsOriginsFor(declaration.initializer, provenance);
          if (origins.length) {
            tsSetBindingOrigins(
              provenance,
              declaration.name.text,
              declaration,
              origins.map((origin) => ({
                ...origin,
                bindingDeclaration: declaration,
              })),
            );
            changed = true;
          }
        }
      }
      for (const declaration of declarations) {
        changed = tsProjectRelationPattern(
          declaration.name,
          declaration.initializer,
          relationProvenance,
        ) || changed;
        if (
          !ts.isIdentifier(declaration.name) ||
          tsHasBindingOrigins(
            relationProvenance,
            declaration.name.text,
            declaration,
          )
        ) continue;
        const origins = tsRelationAliasOrigins(
          declaration.initializer,
          relationProvenance,
        );
        if (origins.length) {
          tsSetBindingOrigins(
            relationProvenance,
            declaration.name.text,
            declaration,
            origins.map((origin) => ({
              ...origin,
              bindingDeclaration: declaration,
            })),
          );
          changed = true;
        }
      }
      for (const declaration of declarations) {
        const targetKey = tsTargetLocationKey(declaration.name);
        if (tsPropagateLocationSubtree(
          targetKey,
          declaration.initializer,
          provenance,
        )) changed = true;
        if (tsPropagateLocationSubtree(
          targetKey,
          declaration.initializer,
          relationProvenance,
        )) changed = true;
        if (
          tsPropagateObjectProperties(
            targetKey,
            declaration.initializer,
            provenance,
          )
        ) changed = true;
        if (
          tsPropagateObjectProperties(
            targetKey,
            declaration.initializer,
            relationProvenance,
          )
        ) changed = true;
      }
      for (const assignment of assignments) {
        const targetKey = tsTargetLocationKey(assignment.left);
        if (tsPropagateLocationSubtree(
          targetKey,
          assignment.right,
          provenance,
        )) changed = true;
        if (tsPropagateLocationSubtree(
          targetKey,
          assignment.right,
          relationProvenance,
        )) changed = true;
        changed = tsProjectPatternAliases(
          assignment.left,
          assignment.right,
          provenance,
        ) || changed;
        changed = tsProjectRelationPattern(
          assignment.left,
          assignment.right,
          relationProvenance,
        ) || changed;
        if (!ts.isIdentifier(assignment.left)) {
          const key = tsTargetLocationKey(assignment.left);
          const origins = tsOriginsFor(assignment.right, provenance);
          if (key && !tsCapEvidence(assignment.right, sourceFile)) {
            tsSetLocationOrigins(provenance, key, origins);
            changed = true;
          }
          const relationOrigins = tsRelationAliasOrigins(
            assignment.right,
            relationProvenance,
          );
          if (
            key &&
            tsRelationCapEvidence(assignment.right, sourceFile).length === 0
          ) {
            tsSetLocationOrigins(
              relationProvenance,
              key,
              relationOrigins,
            );
            changed = true;
          }
          continue;
        }
        const bindingDeclaration = tsLexicalBinding(assignment.left);
        if (
          !tsHasBindingOrigins(
            provenance,
            assignment.left.text,
            bindingDeclaration,
          ) &&
          tsIsCollectionAlias(assignment.right, provenance)
        ) {
          const origins = tsOriginsFor(assignment.right, provenance);
          if (origins.length) {
            tsSetBindingOrigins(
              provenance,
              assignment.left.text,
              bindingDeclaration,
              origins.map((origin) => ({
                ...origin,
                bindingDeclaration,
              })),
            );
            changed = true;
          }
        }
        if (!tsHasBindingOrigins(
          relationProvenance,
          assignment.left.text,
          bindingDeclaration,
        )) {
          const origins = tsRelationAliasOrigins(
            assignment.right,
            relationProvenance,
          );
          if (origins.length) {
            tsSetBindingOrigins(
              relationProvenance,
              assignment.left.text,
              bindingDeclaration,
              origins.map((origin) => ({
                ...origin,
                bindingDeclaration,
              })),
            );
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
    provenanceByScope.set(scope, provenance);
    relationProvenanceByScope.set(scope, relationProvenance);
    if (provenance.size === 0 && relationProvenance.size === 0) continue;
    const combinedProvenance = tsCombinedProvenance(
      provenance,
      relationProvenance,
    );
    const originsFor = (node) => tsRelevantOriginsFor(
      node,
      provenance,
      relationProvenance,
    );

    for (const write of tsManualAggregateWrites(
      scope,
      combinedProvenance,
      originsFor,
    )) {
      if (
        !write.origins.length ||
        tsGuardedBefore(write.node, combinedProvenance, write.origins) ||
        write.origins.some((origin) =>
          tsOriginIsExhaustedPager(origin, write.node, combinedProvenance)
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
        combinedProvenance,
        isDifferenceClaim(name),
      );
      if (!aggregateKind) return;
      const origins = originsFor(expression);
      if (!origins.length) return;
      if (
        tsHasExplicitMarker(node, combinedProvenance, origins) ||
        tsGuardedBefore(node, combinedProvenance, origins)
      ) return;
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

  return {
    findings: dedupeFindings(findings),
    capSites: discoveredCapSites.size,
  };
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
    ? scanDartSource(source, pathName, language)
    : scanTypeScriptSource(source, pathName, language);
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
      name: "cap rejection captures a complete count before a nested try",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any, reserve: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const recipientCount = rows.length;
          let claimed = false;
          try {
            claimed = await reserve({ slotCount: recipientCount });
          } catch {
            throw new Error("reservation unavailable");
          }
          return claimed;
        }
      `,
    },
    {
      name: "unique const arithmetic resolves to the exact query cap",
      language: "typescript",
      expected: 0,
      source: `
        const SAVED_LIMIT = 500;
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: SAVED_LIMIT + 1 });
          if (rows.length >= SAVED_LIMIT + 1) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a distant outer guard is not borrowed by a nested claim",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, reserve: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          try {
            return await reserve({ totalCount: rows.length });
          } catch {
            throw new Error("reservation unavailable");
          }
        }
      `,
    },
    {
      name: "an intervening collection mutation invalidates guard adjacency",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          rows.push({ id: "synthetic" });
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "a claim may not mutate the collection while counting it",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = (rows.pop(), rows.length);
          return totalCount;
        }
      `,
    },
    {
      name: "a guard does not prove a repeatedly evaluated loop claim",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          while ((totalCount = rows.length) > 0) rows.pop();
          return totalCount;
        }
      `,
    },
    {
      name: "collection mutation before the guard invalidates query adjacency",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          rows.pop();
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "alias mutation before the guard invalidates query adjacency",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          const alias = rows;
          alias.pop();
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a transformed capped result is not a direct query binding",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = (await prisma.event.findMany({ take: 501 })).slice(1);
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a sibling declarator may not mutate the capped result",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 }), removed = rows.pop();
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return { totalCount, removed };
        }
      `,
    },
    {
      name: "a rejecting guard may not mutate the surviving else path",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          else rows.pop();
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "nested Prisma take cannot become the outer cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.parent.findMany({
            include: { children: { take: 1000 } },
            take: 501,
          });
          if (rows.length >= 1000) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "nested Prisma relation caps remain incomplete without an outer cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 } },
          });
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "an outer-row guard does not prove nested Prisma relations complete",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            take: 501,
            include: { children: { take: 5 } },
          });
          if (parents.length >= 501) throw new Error("truncated");
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "bracketed Prisma findMany still uses the outer take",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.parent["findMany"]({
            include: { children: { take: 1000 } },
            take: 501,
          });
          if (rows.length >= 1000) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "Prisma cap association is property-order invariant",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.parent.findMany({
            take: 501,
            include: { children: { take: 1000 } },
          });
          if (rows.length >= 1000) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a later options spread can override the outer Prisma cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, options: any) {
          const rows = await prisma.parent.findMany({ take: 501, ...options });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a later conditional spread can override the outer Prisma cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, small: boolean) {
          const rows = await prisma.parent.findMany({
            take: 501,
            ...(small ? { take: 100 } : {}),
          });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a later computed key can override the outer Prisma cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, key: string) {
          const rows = await prisma.parent.findMany({ take: 501, [key]: 100 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a spread-only Prisma cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.parent.findMany({ ...{ take: 100 } });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a const-computed Prisma cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const KEY = "take";
        async function load(prisma: any) {
          const rows = await prisma.parent.findMany({ [KEY]: 100 });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "an explicit Prisma cap safely overrides an earlier spread",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any, options: any) {
          const rows = await prisma.parent.findMany({ ...options, take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "relation-targeted PostgREST limit is not the parent cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const rows = await supabase.from("parents")
            .select("*,children(*)")
            .range(0, 500)
            .limit(1000, { referencedTable: "children" });
          if (rows.length >= 1000) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "request params cap owns the parent over nested relation caps",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const rows = await api.get("/parents", {
            relations: { children: { pageSize: 1000 } },
            params: { pageSize: 501 },
          });
          if (rows.length >= 1000) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "generic queryParameters cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const rows = await api.get("/parents", {
            queryParameters: { pageSize: 100 },
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "generic queryParams cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const rows = await api.get("/parents", {
            queryParams: { pageSize: 100 },
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "generic searchParams cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const rows = await api.get("/parents", {
            searchParams: { pageSize: 100 },
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "bracketed PostgREST limit remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const rows = await supabase.from("parents").select("id")["limit"](100);
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "const-bracketed PostgREST limit remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const METHOD = "limit";
        async function load(supabase: any) {
          const rows = await supabase.from("parents").select("id")[METHOD](100);
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "guarded bracketed PostgREST limit proves completeness",
      language: "typescript",
      expected: 0,
      source: `
        async function load(supabase: any) {
          const rows = await supabase.from("parents").select("id")["limit"](501);
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "guarded const-bracketed PostgREST limit proves completeness",
      language: "typescript",
      expected: 0,
      source: `
        const METHOD = "limit";
        async function load(supabase: any) {
          const rows = await supabase.from("parents").select("id")[METHOD](501);
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "generic repository nested cap is not the parent cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(repository: any) {
          const rows = await repository.list({
            include: { children: { take: 1000 } },
            take: 501,
          });
          if (rows.length >= 1000) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "named function-expression binding shadows an outer cap",
      language: "typescript",
      expected: 1,
      source: `
        const CAP = 501;
        const load = async function CAP(prisma: any) {
          const rows = await prisma.event.findMany({ take: CAP });
          if (rows.length >= CAP) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        };
      `,
    },
    {
      name: "function-scoped var cap shadows an outer constant",
      language: "typescript",
      expected: 1,
      source: `
        const CAP = 501;
        async function load(prisma: any) {
          {
            var CAP = 100;
            queueMicrotask(() => { CAP = 501; });
          }
          const rows = await prisma.event.findMany({ take: CAP });
          if (rows.length >= CAP) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "an imported cap cannot borrow an unrelated helper constant",
      language: "typescript",
      expected: 1,
      source: `
        import { CAP } from "./limits";
        function unrelated() {
          const CAP = 501;
          return CAP;
        }
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: CAP });
          if (rows.length >= CAP) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "lexical cap resolution ignores an unrelated helper constant",
      language: "typescript",
      expected: 0,
      source: `
        const CAP = 501;
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: CAP });
          if (rows.length >= CAP) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
        function unrelated() {
          const CAP = 7;
          return CAP;
        }
      `,
    },
    {
      name: "guard for another capped collection does not dominate",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const guardedRows = await prisma.event.findMany({ take: 501 });
          const claimedRows = await prisma.invoice.findMany({ take: 501 });
          if (guardedRows.length >= 501) throw new Error("truncated");
          return { totalCount: claimedRows.length };
        }
      `,
    },
    {
      name: "every capped origin in a combined claim needs a guard",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const first = await prisma.event.findMany({ take: 501 });
          const second = await prisma.invoice.findMany({ take: 501 });
          const combined = [...first, ...second];
          if (first.length >= 501) throw new Error("truncated");
          return { totalCount: combined.length };
        }
      `,
    },
    {
      name: "guard before capped assignment does not dominate",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let rows: any[] = [];
          if (rows.length >= 501) throw new Error("truncated");
          rows = await prisma.event.findMany({ take: 501 });
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "inverted guard preserves the saturated path",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length < 501) return { items: rows };
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "rejection threshold must match the query cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 1000) throw new Error("truncated");
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "non-const cap values cannot prove rejection",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let cap = 501;
          const rows = await prisma.event.findMany({ take: cap });
          if (rows.length >= cap) throw new Error("truncated");
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "effectful cap expressions cannot prove rejection",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, getCap: () => number) {
          const rows = await prisma.event.findMany({ take: getCap() });
          if (rows.length >= getCap()) throw new Error("truncated");
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "reassigned collection alias cannot borrow an old guard",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const guardedRows = await prisma.event.findMany({ take: 501 });
          const claimedRows = await prisma.invoice.findMany({ take: 501 });
          let rows = guardedRows;
          if (guardedRows.length >= 501) throw new Error("truncated");
          try {
            rows = claimedRows;
            return { totalCount: rows.length };
          } catch {
            throw new Error("unavailable");
          }
        }
      `,
    },
    {
      name: "shadowed collection binding cannot borrow an outer guard",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          const claimedRows = await prisma.invoice.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          try {
            const rows = claimedRows;
            return { totalCount: rows.length };
          } catch {
            throw new Error("unavailable");
          }
        }
      `,
    },
    {
      name: "string cap equality cannot reject numeric length saturation",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: "100" });
          if (rows.length === "100") throw new Error("truncated");
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "deferred callback throw is not a rejection guard",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, callbacks: Array<() => void>) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) {
            callbacks.forEach(() => { throw new Error("truncated"); });
          }
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "caught throw is not a rejection guard",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) {
            try { throw new Error("truncated"); } catch {}
          }
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "partial branch throw is not a rejection guard",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, reject: boolean) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) {
            if (reject) throw new Error("truncated");
          }
          return { totalCount: rows.length };
        }
      `,
    },
    {
      name: "relation-only PostgREST limit taints the capped child aggregate",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const parents = await supabase.from("parents")
            .select("*,children(*)")
            .limit(5, { referencedTable: "children" });
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "relation-only PostgREST range taints the capped child aggregate",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const parents = await supabase.from("parents")
            .select("*,children(*)")
            .range(0, 4, { foreignTable: "children" });
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "a relation limit after a parent range preserves the parent guard",
      language: "typescript",
      expected: 0,
      source: `
        async function load(supabase: any) {
          const parents = await supabase.from("parents")
            .select("*,children(*)")
            .range(0, 500)
            .limit(5, { referencedTable: "children" });
          if (parents.length >= 501) throw new Error("truncated");
          const totalParents = parents.length;
          return totalParents;
        }
      `,
    },
    {
      name: "a const options spread remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const OPTIONS = { take: 100 };
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ ...OPTIONS });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a direct const options object remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const OPTIONS = { take: 100 };
        async function load(prisma: any) {
          const rows = await prisma.event.findMany(OPTIONS);
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a const params object remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const PARAMS = { pageSize: 100 };
        async function load(api: any) {
          const rows = await api.get("/events", { params: PARAMS });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a shorthand const params object remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const params = { pageSize: 100 };
        async function load(api: any) {
          const rows = await api.get("/events", { params });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "an aggregate callback array alias may not mutate the collection",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.reduce(
            (sum, _row, _index, array) => (array.pop(), sum + 1),
            0,
          );
          return totalCount;
        }
      `,
    },
    {
      name: "a transformed callback array alias may not mutate the collection",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.map(
            (_row, _index, array) => (array.pop(), 1),
          ).length;
          return totalCount;
        }
      `,
    },
    {
      name: "a no-argument closure may not mutate before an adjacent count",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          function mutate() { rows.pop(); }
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = (mutate(), rows.length);
          return totalCount;
        }
      `,
    },
    {
      name: "a sliced prefix is not the complete collection count",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501 });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.slice(0, 1).length;
          return totalCount;
        }
      `,
    },
    {
      name: "a nested Prisma cap does not taint the parent count",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 } },
          });
          const totalParents = parents.length;
          return totalParents;
        }
      `,
    },
    {
      name: "a nested Prisma cap does not taint an uncapped sibling relation",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 }, teachers: true },
          });
          const totalTeachers = parents.reduce(
            (sum, parent) => sum + parent.teachers.length,
            0,
          );
          return totalTeachers;
        }
      `,
    },
    {
      name: "a nested Prisma cap does not taint a guarded parent scalar sum",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            take: 501,
            include: { children: { take: 5 } },
          });
          if (parents.length >= 501) throw new Error("truncated");
          const totalAmount = parents.reduce(
            (sum, parent) => sum + parent.amount,
            0,
          );
          return totalAmount;
        }
      `,
    },
    {
      name: "a scalar field named limit in Prisma select is not a relation cap",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({ select: { limit: true } });
          const totalParents = parents.length;
          return totalParents;
        }
      `,
    },
    {
      name: "inverted truncation metadata does not suppress",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          return { totalCount: rows.length, truncated: rows.length < 100 };
        }
      `,
    },
    {
      name: "wrong-threshold truncation metadata does not suppress",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          return { totalCount: rows.length, truncated: rows.length >= 1000 };
        }
      `,
    },
    {
      name: "metadata for another capped origin does not suppress",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          const other = await prisma.invoice.findMany({ take: 100 });
          return { totalCount: rows.length, truncated: other.length >= 100 };
        }
      `,
    },
    {
      name: "exact truncation metadata identifies an honest prefix",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          return { totalCount: rows.length, truncated: rows.length >= 100 };
        }
      `,
    },
    {
      name: "a nonunique in-list does not erase the cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, statuses: string[]) {
          const rows = await prisma.event.findMany({
            where: { status: { in: statuses } },
            take: statuses.length,
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "an OR-nested id in-list does not erase the cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, ids: string[]) {
          const rows = await prisma.event.findMany({
            where: { OR: [{ id: { in: ids } }, { active: true }] },
            take: ids.length,
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a relation-nested id in-list does not erase the parent cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, ids: string[]) {
          const rows = await prisma.event.findMany({
            where: { children: { some: { id: { in: ids } } } },
            take: ids.length,
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "wrong-threshold pager does not prove exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor = 0;
          for (;;) {
            const page = await prisma.event.findMany({ take: 100, skip: cursor });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor += 100;
            if (page.length < 1000) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an early full-page pager exit does not prove exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor = 0;
          let iterations = 0;
          for (;;) {
            const page = await prisma.event.findMany({ take: 100, skip: cursor });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor += 100;
            if (page.length < 100) break;
            if (++iterations >= 1) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "unused fake pager progression does not prove exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor = 0;
          for (;;) {
            const page = await prisma.event.findMany({ take: 100 });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = cursor;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a switch-local break does not prove pager exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, stop: boolean) {
          let totalCount = 0;
          let cursor = 0;
          for (;;) {
            const page = await prisma.event.findMany({ take: 100, skip: cursor });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor += 100;
            if (page.length < 100) {
              switch (1) { case 1: break; }
            }
            if (stop) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a closure claim inherits its outer capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          return function totalCount() { return rows.length; };
        }
      `,
    },
    {
      name: "an assignment alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          let copy;
          copy = rows;
          const totalCount = copy.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a shorthand static take supports an exact guard",
      language: "typescript",
      expected: 0,
      source: `
        const take = 501;
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take });
          if (rows.length >= take) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a shorthand static request limit supports an exact guard",
      language: "typescript",
      expected: 0,
      source: `
        const limit = 501;
        async function load(api: any) {
          const rows = await api.get("/events", { params: { limit } });
          if (rows.length >= limit) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a static non-cap computed suffix cannot override take",
      language: "typescript",
      expected: 0,
      source: `
        const KEY = "where";
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 501, [KEY]: { id: "a" } });
          if (rows.length >= 501) throw new Error("truncated");
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a computed static PostgREST relation key does not cap parents",
      language: "typescript",
      expected: 0,
      source: `
        const KEY = "referencedTable";
        async function load(supabase: any) {
          const parents = await supabase.from("parents")
            .select("*,children(*)")
            .limit(5, { [KEY]: "children" });
          const totalParents = parents.length;
          return totalParents;
        }
      `,
    },
    {
      name: "a concatenated static cap key remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const PREFIX = "ta";
        const KEY = PREFIX + "ke";
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ [KEY]: 100 });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a nested const Prisma relation options cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        const CHILDREN = { take: 5 };
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({ include: { children: CHILDREN } });
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "a generic nested relation cap remains detectable",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const parents = await api.get("/parents", {
            relations: { children: { pageSize: 5 } },
          });
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "a parent guard does not hide a generic nested relation cap",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const parents = await api.get("/parents", {
            params: { pageSize: 501 },
            relations: { children: { pageSize: 5 } },
          });
          if (parents.length >= 501) throw new Error("truncated");
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "relation-first PostgREST chaining keeps child incompleteness",
      language: "typescript",
      expected: 1,
      source: `
        async function load(supabase: any) {
          const parents = await supabase.from("parents")
            .select("*,children(*)")
            .limit(5, { referencedTable: "children" })
            .range(0, 500);
          if (parents.length >= 501) throw new Error("truncated");
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "later metadata spread cannot preserve a truncation admission",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, metadata: object) {
          const rows = await prisma.event.findMany({ take: 100 });
          return {
            totalCount: rows.length,
            truncated: rows.length >= 100,
            ...metadata,
          };
        }
      `,
    },
    {
      name: "effectful metadata evaluation cannot preserve completeness",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          function mutate() { rows.pop(); }
          return {
            totalCount: rows.length,
            sideEffect: mutate(),
            truncated: rows.length >= 100,
          };
        }
      `,
    },
    {
      name: "mutation before metadata invalidates a truncation admission",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          rows.pop();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "alias mutation before metadata invalidates a truncation admission",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const alias = rows;
          alias.pop();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "length mutation before metadata invalidates completeness",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          rows.length = 0;
          return { totalCount: rows.length, complete: rows.length < 5 };
        }
      `,
    },
    {
      name: "transformed metadata binding cannot stand for the query result",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          const prefix = rows.slice(0, 10);
          return {
            totalCount: prefix.length,
            truncated: prefix.length >= 100,
          };
        }
      `,
    },
    {
      name: "literal partial metadata remains an honest admission",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          return { totalCount: rows.length, partial: true };
        }
      `,
    },
    {
      name: "a shadowed uncapped collection does not inherit outer provenance",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          {
            const rows = [{ id: "local" }];
            const totalCount = rows.length;
            return totalCount;
          }
        }
      `,
    },
    {
      name: "an object property name does not inherit collection provenance",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          const local = { rows: [{ id: "local" }] };
          const totalCount = local.rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "an unrelated inner shadow does not hide the outer capped collection",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 100 });
          { const rows = [{ id: "local" }]; void rows; }
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "same-scope var redeclarations share capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          var rows;
          var rows = await prisma.event.findMany({ take: 5 });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a parameter and var redeclaration share one binding",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, rows: any[]) {
          var rows = await prisma.event.findMany({ take: 5 });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "an object property preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const holder = { rows };
          const totalCount = holder.rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a property assignment preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const holder: any = {};
          holder.rows = rows;
          const totalCount = holder.rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a this-property query binding preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        class Loader {
          async load(prisma: any) {
            this.rows = await prisma.event.findMany({ take: 5 });
            const totalCount = this.rows.length;
            return totalCount;
          }
        }
      `,
    },
    {
      name: "a direct relation collection alias preserves relation provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 } },
          });
          const children = parents[0].children;
          const totalChildren = children.length;
          return totalChildren;
        }
      `,
    },
    {
      name: "an array-destructured relation alias preserves relation provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 } },
          });
          const [parent] = parents;
          const children = parent.children;
          const totalChildren = children.length;
          return totalChildren;
        }
      `,
    },
    {
      name: "an unrelated relation-shaped property does not consume a relation cap",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any, other: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 } },
          });
          const totalAmount = parents.reduce(
            (sum, parent) => sum + parent.amount + other.children.length,
            0,
          );
          return totalAmount;
        }
      `,
    },
    {
      name: "relation path order cannot be reversed",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { include: { events: { take: 5 } } } } },
          });
          const totalChildren = parents.reduce(
            (sum, parent) => sum + parent.events.children.length,
            0,
          );
          return totalChildren;
        }
      `,
    },
    {
      name: "a callback-local cap does not taint its uncapped owner result",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any, transaction: any) {
          const rows = await transaction(async () => {
            await prisma.event.findMany({ take: 5 });
            return [];
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "sibling destructured collections cannot borrow metadata proof",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          const { items, rows } = await api.get("/events", {
            params: { limit: 5 },
          });
          return {
            totalRows: rows.length,
            truncated: items.length >= 5,
          };
        }
      `,
    },
    {
      name: "a conditional collection alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, choose: boolean) {
          const rows = await prisma.event.findMany({ take: 5 });
          const selected = choose ? rows : rows;
          const totalCount = selected.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a concatenated collection alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const selected = ([] as any[]).concat(rows);
          const totalCount = selected.length;
          return totalCount;
        }
      `,
    },
    {
      name: "a default-parameter alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          function summarize(selected = rows) {
            const totalCount = selected.length;
            return totalCount;
          }
          return summarize();
        }
      `,
    },
    {
      name: "a closure property alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const holder = { rows };
          function summarize() {
            const totalCount = holder.rows.length;
            return totalCount;
          }
          return summarize();
        }
      `,
    },
    {
      name: "input-cardinality proof rejects a skipped id subset",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, ids: string[]) {
          const rows = await prisma.event.findMany({
            where: { id: { in: ids } },
            take: ids.length,
            skip: 1,
          });
          const totalCount = rows.length;
          return totalCount;
        }
      `,
    },
    {
      name: "pager page mutation invalidates short-page exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            page.pop();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager length assignment invalidates short-page exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            page.length = 0;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager alias mutation invalidates short-page exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            const alias = page;
            alias.pop();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager reorder invalidates keyset advancement",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            page.reverse();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager cursor must advance from the unique last-row id",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = page[page.length - 1]?.tenant_id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager cursor object cannot hide an unrelated id",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: any;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = { seen: page[page.length - 1]?.id, id: other.id };
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "keyset pager requires an explicit unique id ordering",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "keyset pager rejects a dynamic id order direction",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, direction: "asc" | "desc") {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: direction },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "nested domain cursor does not establish pagination",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, cursor: string | undefined) {
          let totalCount = 0;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              where: { audit: { cursor } },
            });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a comparison is not an extra pager state write",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            void (cursor === undefined);
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an extra pager state assignment invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            cursor = page[page.length - 1]?.id;
            cursor = cursor;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a labeled break cannot bypass pager exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, stop: boolean) {
          let totalCount = 0;
          let cursor: string | undefined;
          outer: for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            if (stop) break outer;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a labeled continue cannot bypass pager advancement",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, retry: boolean) {
          let totalCount = 0;
          let cursor: string | undefined;
          outer: for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            if (retry) continue outer;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager object alias mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            const holder = { page };
            holder.page.pop();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager element alias mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            [page][0].pop();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager object escape invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, mutate: (value: any) => void) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            mutate({ page });
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager row mutation invalidates unique cursor advancement",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const victim of page) {
              totalCount += 1;
              victim.id = other.id;
            }
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager last-row alias mutation invalidates cursor advancement",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            const last = page[page.length - 1];
            last.id = other.id;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "pager callback array mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += Number(Boolean(row));
            page.map((_row, _index, array) => array.pop());
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "transformed query cursor does not prove pager linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor + "x" }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a comma-expression query cursor does not prove linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? {
                cursor: { id: (void cursor, other.id) },
                skip: 1,
              } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a later cursor override invalidates pager linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              cursor: { id: cursor },
              ...{ cursor: { id: other.id } },
              skip: 1,
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a computed later cursor override invalidates pager linkage",
      language: "typescript",
      expected: 1,
      source: `
        const CURSOR_KEY = "cursor";
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              cursor: { id: cursor },
              [CURSOR_KEY]: { id: other.id },
              skip: 1,
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "Prisma keyset pager requires skip one",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor } } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "Prisma keyset pager rejects skip greater than one",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 2 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an unrelated nested order call cannot prove pager ordering",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any, children: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.get("/events", {
              params: { limit: 100, cursor },
              include: children.order("id"),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an unrelated nested gt call cannot prove pager linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any, children: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.get("/events", {
              params: { limit: 100 },
              orderBy: { id: "asc" },
              include: children.gt("id", cursor),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an early short-page exit cannot drop the final partial page",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            if (page.length < 100) break;
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a destructuring pager state write invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            ({ cursor } = { cursor: other.id });
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an invoked closure pager state write invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          const corrupt = () => { cursor = "bad"; };
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            corrupt();
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "offset pager requires deterministic ordering",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          for (let offset = 0;; offset += 100) {
            const page = await prisma.event.findMany({ take: 100, skip: offset });
            for (const row of page) totalCount += 1;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a transformed offset does not prove pager linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          for (let offset = 0;; offset += 100) {
            const page = await prisma.event.findMany({
              take: 100,
              skip: Math.max(offset, 1000),
              orderBy: { id: "asc" },
            });
            for (const row of page) totalCount += 1;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a later offset override invalidates pager linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          for (let offset = 0;; offset += 100) {
            const page = await prisma.event.findMany({
              take: 100,
              skip: offset,
              ...{ skip: 1000 },
              orderBy: { id: "asc" },
            });
            for (const row of page) totalCount += 1;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an array-literal destructuring alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const [copy] = [rows];
          return { totalCount: copy.length };
        }
      `,
    },
    {
      name: "an object-literal destructuring alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const { copy } = { copy: rows };
          return { totalCount: copy.length };
        }
      `,
    },
    {
      name: "an array destructuring assignment preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          let copy: any[] = [];
          [copy] = [rows];
          return { totalCount: copy.length };
        }
      `,
    },
    {
      name: "an object destructuring assignment preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          let copy: any[] = [];
          ({ copy } = { copy: rows });
          return { totalCount: copy.length };
        }
      `,
    },
    {
      name: "nested relation destructuring preserves relation provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const parents = await prisma.parent.findMany({
            include: { children: { take: 5 } },
          });
          const [{ children }] = parents;
          return { totalChildren: children.length };
        }
      `,
    },
    {
      name: "a nonstandard exact property hop preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const holder = { batch: rows };
          const copy = holder.batch;
          return { totalCount: copy.length };
        }
      `,
    },
    {
      name: "a computed exact property hop preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        const KEY = "batch";
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const holder = { [KEY]: rows };
          const copy = holder[KEY];
          return { totalCount: copy.length };
        }
      `,
    },
    {
      name: "a destructured alias mutation invalidates truncation metadata",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const { copy } = { copy: rows };
          copy.pop();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "an invoked declaration mutation invalidates truncation metadata",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          function mutate() { rows.pop(); }
          const rows = await prisma.event.findMany({ take: 5 });
          mutate();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "an invoked object method mutation invalidates truncation metadata",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const actions = { mutate() { rows.pop(); } };
          const rows = await prisma.event.findMany({ take: 5 });
          actions.mutate();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "a dormant declaration does not invalidate truncation metadata",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          function neverCalled() { rows.pop(); }
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "a dormant arrow does not invalidate truncation metadata",
      language: "typescript",
      expected: 0,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const neverCalled = () => rows.pop();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "an array-destructured pager row mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 1,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            const [last] = page;
            last.id = other.id;
            cursor = page[page.length - 1]?.id;
            if (page.length < 1) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a nested assignment page escape invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          let holder: any;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            holder = { page };
            holder.page.pop();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an inverse conditional cursor does not prove exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100,
              orderBy: { id: "asc" },
              ...(cursor ? {} : { cursor: { id: cursor }, skip: 1 }),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a nonzero initial offset does not prove exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          for (let offset = 1000;; offset += 100) {
            const page = await prisma.event.findMany({
              take: 100, skip: offset, orderBy: { id: "asc" },
            });
            for (const row of page) totalCount += 1;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a nonempty initial cursor does not prove exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined = "midpoint";
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a body-local pager state does not survive the back edge",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          for (;;) {
            let offset = 0;
            const page = await prisma.event.findMany({
              take: 100, skip: offset, orderBy: { id: "asc" },
            });
            for (const row of page) totalCount += 1;
            offset += 100;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a mutated cursor options object does not prove linkage",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, other: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const paging: any = { cursor: { id: cursor }, skip: 1 };
            paging.cursor = { id: other.id };
            const page = await prisma.event.findMany({
              ...paging, take: 100, orderBy: { id: "asc" },
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a mutated ordering object does not prove deterministic order",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const ordering: any = { id: "asc" };
            delete ordering.id;
            ordering.createdAt = "asc";
            const page = await prisma.event.findMany({
              take: 100, orderBy: ordering,
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an aliased invoked cursor mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          const corrupt = () => { cursor = "bad"; };
          const alias = corrupt;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            alias();
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "function call syntax cannot hide a cursor mutation",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          const corrupt = () => { cursor = "bad"; };
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            corrupt.call(null);
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "a constructor page escape invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any, Mutator: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            new Mutator(page);
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "callback arguments cannot hide a page mutation",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            page.map(function () { (arguments[2] as any[]).pop(); });
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "descending PostgREST order rejects a greater-than cursor",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.from("events").select("*")
              .order("id", { ascending: false })
              .gt("id", cursor).limit(100);
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "generic pagination cannot borrow from another request argument",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.request(
              { cursor, orderBy: { id: "asc" } },
              "/events",
              { params: { limit: 100 } },
            );
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "ascending PostgREST greater-than pager proves exhaustion",
      language: "typescript",
      expected: 0,
      expectedCapSites: 1,
      source: `
        async function load(api: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.from("events").select("*")
              .order("id", { ascending: true })
              .gt("id", cursor).limit(100);
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "descending PostgREST less-than pager proves exhaustion",
      language: "typescript",
      expected: 0,
      expectedCapSites: 1,
      source: `
        async function load(api: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.from("events").select("*")
              .order("id", { ascending: false })
              .lt("id", cursor).limit(100);
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "generic pager options prove only their own capped request",
      language: "typescript",
      expected: 0,
      expectedCapSites: 1,
      source: `
        async function load(api: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.request("/events", {
              params: { limit: 100, cursor, orderBy: { id: "asc" } },
            });
            for (const row of page) totalCount += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an aliased object keeps exact property provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          const rows = await prisma.event.findMany({ take: 5 });
          const holder = { batch: rows };
          const alias = holder;
          return { totalCount: alias.batch.length };
        }
      `,
    },
    {
      name: "a dormant page-mutating closure does not invalidate exhaustion",
      language: "typescript",
      expected: 0,
      expectedCapSites: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            const neverCalled = () => page.pop();
            void neverCalled;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "an invoked page-mutating closure invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          let totalCount = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await prisma.event.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) totalCount += 1;
            const mutate = () => page.pop();
            const alias = mutate;
            alias();
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return totalCount;
        }
      `,
    },
    {
      name: "recursive invoked mutation analysis terminates and fails closed",
      language: "typescript",
      expected: 1,
      source: `
        async function load(prisma: any) {
          function first() { second(); }
          function second() { rows.pop(); first(); }
          const rows = await prisma.event.findMany({ take: 5 });
          first();
          return { totalCount: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "an array destructuring default preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          const rows = await p.x.findMany({ take: 5 });
          const [copy = rows] = [];
          return { total: copy.length };
        }
      `,
    },
    {
      name: "an object destructuring default preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          const rows = await p.x.findMany({ take: 5 });
          const { copy = rows } = {};
          return { total: copy.length };
        }
      `,
    },
    {
      name: "an array rest alias preserves capped provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          const rows = await p.x.findMany({ take: 5 });
          const [...copy] = rows;
          return { total: copy.length };
        }
      `,
    },
    {
      name: "an object rest alias preserves exact property provenance",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          const rows = await p.x.findMany({ take: 5 });
          const holder = { data: rows };
          const { ...copy } = holder;
          return { total: copy.data.length };
        }
      `,
    },
    {
      name: "a destructured callable mutation invalidates metadata",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          const helper = { mutate() { rows.pop(); } };
          const { mutate } = helper;
          const rows = await p.x.findMany({ take: 5 });
          mutate();
          return { total: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "a conditional callable mutation invalidates metadata",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any, flag: boolean) {
          function mutate() { rows.pop(); }
          const noop = () => {};
          const rows = await p.x.findMany({ take: 5 });
          const action = flag ? mutate : noop;
          action();
          return { total: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "a default-parameter callable mutation invalidates metadata",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          function invoke(fn = () => rows.pop()) { fn(); }
          const rows = await p.x.findMany({ take: 5 });
          invoke();
          return { total: rows.length, truncated: rows.length >= 5 };
        }
      `,
    },
    {
      name: "a static later spread clears stale property provenance",
      language: "typescript",
      expected: 0,
      expectedCapSites: 1,
      source: `
        async function load(p: any) {
          const rows = await p.x.findMany({ take: 5 });
          const holder = { batch: rows, ...{ batch: [] } };
          return { total: holder.batch.length };
        }
      `,
    },
    {
      name: "a later assignment clears stale property provenance",
      language: "typescript",
      expected: 0,
      expectedCapSites: 1,
      source: `
        async function load(p: any) {
          const rows = await p.x.findMany({ take: 5 });
          const holder: any = { batch: rows };
          holder.batch = [];
          return { total: holder.batch.length };
        }
      `,
    },
    {
      name: "a pager rest alias mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any, other: any) {
          let total = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await p.x.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) total += 1;
            const [...copy] = page;
            copy[copy.length - 1].id = other.id;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return total;
        }
      `,
    },
    {
      name: "a named callback page mutation invalidates exhaustion",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          let total = 0;
          let cursor: string | undefined;
          function mutate(_row: any, _index: number, array: any[]) { array.pop(); }
          for (;;) {
            const page = await p.x.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) total += 1;
            page.map(mutate);
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return total;
        }
      `,
    },
    {
      name: "a mutable callable binding cannot hide a cursor write",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          let total = 0;
          let cursor: string | undefined;
          let corrupt = () => { cursor = "bad"; };
          for (;;) {
            const page = await p.x.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) total += 1;
            cursor = page[page.length - 1]?.id;
            corrupt();
            if (page.length < 100) break;
          }
          return total;
        }
      `,
    },
    {
      name: "an eager preloop callback cannot alter the initial cursor",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any, other: any) {
          let total = 0;
          let cursor: string | undefined;
          [0].forEach(() => { cursor = other.id; });
          for (;;) {
            const page = await p.x.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) total += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return total;
        }
      `,
    },
    {
      name: "generic pager proof stays inside the cap-owning container",
      language: "typescript",
      expected: 1,
      source: `
        async function load(api: any) {
          let total = 0;
          let cursor: string | undefined;
          for (;;) {
            const page = await api.get("/events", {
              cursor, orderBy: { id: "asc" }, params: { limit: 100 },
            });
            for (const row of page) total += 1;
            cursor = page[page.length - 1]?.id;
            if (page.length < 100) break;
          }
          return total;
        }
      `,
    },
    {
      name: "a reassigned callable object cannot hide a cursor write",
      language: "typescript",
      expected: 1,
      source: `
        async function load(p: any) {
          let total = 0;
          let cursor: string | undefined;
          const ops: any = { run: () => {} };
          ops.run = () => { cursor = "bad"; };
          for (;;) {
            const page = await p.x.findMany({
              take: 100, orderBy: { id: "asc" },
              ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
            });
            for (const row of page) total += 1;
            cursor = page[page.length - 1]?.id;
            ops.run();
            if (page.length < 100) break;
          }
          return total;
        }
      `,
    },
    {
      name: "exhaustive pager accumulator passes",
      language: "typescript",
      expected: 0,
      source: `
        async function load(supabase: any) {
          let totalCount = 0;
          for (let from = 0;; from += 500) {
            const { data: page } = await supabase.from("events")
              .select("id")
              .order("id")
              .range(from, from + 499);
            for (const row of page) totalCount += Number(Boolean(row));
            if (page.length < 500) break;
          }
          return { total: totalCount };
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
              orderBy: { id: "asc" },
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
    if (actual.findings.length !== testCase.expected) {
      failures.push(
        `${testCase.name}: expected ${testCase.expected}, got ${actual.findings.length}`,
      );
    }
    if (
      testCase.expectedCapSites != null &&
      actual.capSites !== testCase.expectedCapSites
    ) {
      failures.push(
        `${testCase.name}: expected ${testCase.expectedCapSites} cap site(s), got ${actual.capSites}`,
      );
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
