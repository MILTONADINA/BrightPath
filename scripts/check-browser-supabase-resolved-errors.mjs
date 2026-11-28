#!/usr/bin/env node
/**
 * INV-CONC-005 — Supabase Auth and Edge Functions resolve ordinary failures as
 * `{ error }`. Browser callers must observe that field or hand the complete
 * result to their caller; a rejection-only catch is not enough.
 *
 * This detector scans both browser production surfaces with the TypeScript AST.
 * Its baseline is identity-bound (path + location + method + call fingerprint),
 * so closing one reviewed debt site cannot subsidise a new unchecked site in a
 * different file or surface. A relevant call population that grows past its
 * recorded floor also fails until --update records it, so a call cannot appear
 * silently. `--update` keeps the baseline's reviewed note; `--note TEXT`
 * replaces it. A recorded population of zero is cross-checked by the
 * independent text witness scripts/check-browser-supabase-zero-witness.mjs.
 *
 * Usage:
 *   node scripts/check-browser-supabase-resolved-errors.mjs
 *   node scripts/check-browser-supabase-resolved-errors.mjs --selftest
 *   node scripts/check-browser-supabase-resolved-errors.mjs --update
 *   node scripts/check-browser-supabase-resolved-errors.mjs --update --reviewed-deletions REV
 *   node scripts/check-browser-supabase-resolved-errors.mjs --update --note TEXT
 *   node scripts/check-browser-supabase-resolved-errors.mjs --print-baseline
 *   node scripts/check-browser-supabase-resolved-errors.mjs --evidence-json PATH
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import {
  dirname,
  extname,
  isAbsolute,
  join,
  normalize,
  relative,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { updateShrinkOnlyRatchet } from "./shrink-only-ratchet.mjs";

const ROOT = normalize(resolve("."));
const BASELINE_FILE = "scripts/.browser-supabase-resolved-errors-baseline";
const CLAUSE = "INV-CONC-005";
const SURFACE_NAMES = ["portal", "marketing"];
const SURFACES = {
  portal: normalize(resolve("apps/portal/src")),
  marketing: normalize(resolve("apps/marketing/src")),
};
const SOURCE_EXTENSIONS = new Set([".js", ".jsx", ".ts", ".tsx"]);
const SKIP_DIRECTORIES = new Set([
  ".git",
  ".next",
  "__generated__",
  "__mocks__",
  "__tests__",
  "build",
  "coverage",
  "dist",
  "generated",
  "node_modules",
  "test",
  "tests",
  "vendor",
]);
const OFF_LIMITS = new Set([
  normalize(resolve("apps/portal/src/integrations/supabase/client.ts")),
  normalize(resolve("apps/portal/src/integrations/supabase/types.ts")),
]);

/**
 * Public @supabase/auth-js 2.111 method inventory whose promise fulfils with a
 * result carrying `error`. Keeping spellings explicit prevents a broad
 * `.auth.*()` regex from treating subscription / lifecycle methods as results,
 * while an unknown Auth spelling is a hard scanner error rather than a skip.
 */
export const METHOD_INVENTORY = Object.freeze({
  auth: Object.freeze([
    "exchangeCodeForSession",
    "getClaims",
    "getSession",
    "getUser",
    "getUserIdentities",
    "initialize",
    "linkIdentity",
    "reauthenticate",
    "refreshSession",
    "registerPasskey",
    "resend",
    "resetPasswordForEmail",
    "setSession",
    "signInAnonymously",
    "signInWithIdToken",
    "signInWithOAuth",
    "signInWithOtp",
    "signInWithPasskey",
    "signInWithPassword",
    "signInWithSSO",
    "signInWithWeb3",
    "signOut",
    "signUp",
    "unlinkIdentity",
    "updateUser",
    "verifyOtp",
  ]),
  "auth.admin": Object.freeze([
    "createUser",
    "deleteUser",
    "generateLink",
    "getUserById",
    "inviteUserByEmail",
    "listUsers",
    "signOut",
    "updateUserById",
  ]),
  "auth.admin.customProviders": Object.freeze([
    "createProvider",
    "deleteProvider",
    "getProvider",
    "listProviders",
    "updateProvider",
  ]),
  "auth.admin.mfa": Object.freeze(["deleteFactor", "listFactors"]),
  "auth.admin.oauth": Object.freeze([
    "createClient",
    "deleteClient",
    "getClient",
    "listClients",
    "regenerateClientSecret",
    "updateClient",
  ]),
  "auth.admin.passkey": Object.freeze(["deletePasskey", "listPasskeys"]),
  "auth.mfa": Object.freeze([
    "challenge",
    "challengeAndVerify",
    "enroll",
    "getAuthenticatorAssuranceLevel",
    "listFactors",
    "unenroll",
    "verify",
  ]),
  "auth.oauth": Object.freeze([
    "approveAuthorization",
    "denyAuthorization",
    "getAuthorizationDetails",
    "listGrants",
    "revokeGrant",
  ]),
  "auth.passkey": Object.freeze([
    "delete",
    "list",
    "startAuthentication",
    "startRegistration",
    "update",
    "verifyAuthentication",
    "verifyRegistration",
  ]),
  functions: Object.freeze(["invoke"]),
});

const NON_RESULT_AUTH_METHODS = new Set([
  "auth.dispose",
  "auth.isThrowOnErrorEnabled",
  "auth.onAuthStateChange",
  "auth.startAutoRefresh",
  "auth.stopAutoRefresh",
]);
const INVENTORY_PATHS = new Set(
  Object.entries(METHOD_INVENTORY).flatMap(([namespace, methods]) =>
    methods.map((method) => `${namespace}.${method}`),
  ),
);
const METHOD_INVENTORY_DOCUMENT = Object.fromEntries(
  Object.entries(METHOD_INVENTORY).map(([key, values]) => [key, [...values]]),
);
const INVENTORY_SHA256 = inventorySha256(METHOD_INVENTORY_DOCUMENT);

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function inventorySha256(inventory) {
  if (!inventory || typeof inventory !== "object" || Array.isArray(inventory)) {
    return null;
  }
  return sha256(JSON.stringify(inventory));
}

function displayPath(path) {
  const rel = relative(ROOT, path);
  return normalize(rel.startsWith("..") || isAbsolute(rel) ? path : rel);
}

function scriptKind(path) {
  if (/\.tsx$/i.test(path)) return ts.ScriptKind.TSX;
  if (/\.jsx$/i.test(path)) return ts.ScriptKind.JSX;
  if (/\.js$/i.test(path)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

export function isBrowserProductionSource(path) {
  const absolute = normalize(resolve(path));
  if (!SOURCE_EXTENSIONS.has(extname(absolute).toLowerCase())) return false;
  if (/\.d\.ts$/i.test(absolute)) return false;
  if (OFF_LIMITS.has(absolute)) return false;
  if (/\.(?:spec|test|stories)\.[cm]?[jt]sx?$/i.test(absolute)) return false;
  const parts = absolute.split(/[\\/]+/);
  return !parts.some((part) => SKIP_DIRECTORIES.has(part));
}

export function listSurfaceSources(surfaceName) {
  const root = SURFACES[surfaceName];
  if (!root) throw new Error(`unknown browser surface: ${surfaceName}`);
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`missing production source root: ${displayPath(root)}`);
  }
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = normalize(join(dir, entry.name));
      if (entry.isDirectory()) {
        if (!SKIP_DIRECTORIES.has(entry.name)) walk(path);
      } else if (entry.isFile() && isBrowserProductionSource(path)) {
        files.push(path);
      }
    }
  }
  walk(root);
  return files.sort();
}

function parseSource(file, source) {
  const ast = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    scriptKind(file),
  );
  if (ast.parseDiagnostics.length) {
    const diagnostic = ast.parseDiagnostics[0];
    const where = ast.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
    throw new Error(
      `${file}:${where.line + 1}:${where.character + 1}: TypeScript parse error: ` +
        ts.flattenDiagnosticMessageText(diagnostic.messageText, " "),
    );
  }
  return ast;
}

function unwrapDown(node) {
  let current = node;
  while (
    current &&
    (ts.isAwaitExpression(current) ||
      ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isNonNullExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isSatisfiesExpression?.(current))
  ) {
    current = current.expression;
  }
  return current;
}

function transparentParent(node) {
  const parent = node.parent;
  if (!parent) return null;
  if (
    (ts.isAwaitExpression(parent) ||
      ts.isParenthesizedExpression(parent) ||
      ts.isAsExpression(parent) ||
      ts.isNonNullExpression(parent) ||
      ts.isTypeAssertionExpression(parent) ||
      ts.isSatisfiesExpression?.(parent)) &&
    parent.expression === node
  ) {
    return parent;
  }
  return null;
}

function climbTransparent(node) {
  let current = node;
  let parent;
  while ((parent = transparentParent(current))) current = parent;
  return current;
}

function propertySegments(expression) {
  const segments = [];
  let node = unwrapDown(expression);
  while (node) {
    if (ts.isIdentifier(node)) {
      segments.unshift(node.text);
      return segments;
    }
    if (ts.isPropertyAccessExpression(node)) {
      segments.unshift(node.name.text);
      node = unwrapDown(node.expression);
      continue;
    }
    if (ts.isElementAccessExpression(node)) {
      const key = unwrapDown(node.argumentExpression);
      if (!key || (!ts.isStringLiteral(key) && !ts.isNoSubstitutionTemplateLiteral(key))) {
        return null;
      }
      segments.unshift(key.text);
      node = unwrapDown(node.expression);
      continue;
    }
    return null;
  }
  return null;
}

function propertyName(node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) {
    const key = unwrapDown(node.argumentExpression);
    if (key && (ts.isStringLiteral(key) || ts.isNoSubstitutionTemplateLiteral(key))) {
      return key.text;
    }
  }
  return null;
}

function callName(expression) {
  const node = unwrapDown(expression);
  if (ts.isIdentifier(node)) return node.text;
  return propertyName(node) ?? "";
}

function isCreateClientCall(node) {
  return ts.isCallExpression(node) && callName(node.expression) === "createClient";
}

function bindingProperty(element) {
  if (element.propertyName) {
    if (ts.isIdentifier(element.propertyName) || ts.isStringLiteral(element.propertyName)) {
      return element.propertyName.text;
    }
    return null;
  }
  return ts.isIdentifier(element.name) ? element.name.text : null;
}

/** Resolve aliases such as `const auth = supabase.auth` and
 * `const { invoke } = supabase.functions` to canonical SDK paths. */
function buildAliases(ast) {
  const aliases = new Map();
  const declarations = [];

  function seed(node) {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const moduleName = node.moduleSpecifier.text.toLowerCase();
      if (moduleName.includes("supabase") && node.importClause) {
        const clause = node.importClause;
        if (clause.name && /supabase/i.test(clause.name.text)) aliases.set(clause.name.text, []);
        if (clause.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) {
            if (/supabase/i.test(clause.namedBindings.name.text)) {
              aliases.set(clause.namedBindings.name.text, []);
            }
          } else {
            for (const item of clause.namedBindings.elements) {
              const imported = item.propertyName?.text ?? item.name.text;
              if (/supabase/i.test(imported) || /supabase/i.test(item.name.text)) {
                aliases.set(item.name.text, []);
              }
            }
          }
        }
      }
    }
    if (ts.isParameter(node) && ts.isIdentifier(node.name)) {
      const typeText = node.type?.getText(ast) ?? "";
      if (/SupabaseClient/.test(typeText) || /supabase/i.test(node.name.text)) {
        aliases.set(node.name.text, []);
      }
    }
    if (ts.isVariableDeclaration(node) && node.initializer) declarations.push(node);
    ts.forEachChild(node, seed);
  }
  seed(ast);
  aliases.set("supabase", []);

  function canonicalSegments(expression) {
    const raw = propertySegments(expression);
    if (!raw?.length) return null;
    const prefix = aliases.get(raw[0]);
    if (prefix) return [...prefix, ...raw.slice(1)];
    const supabaseAt = raw.findLastIndex((segment) => /supabase/i.test(segment));
    if (supabaseAt < 0) return null;
    const authAt = raw.indexOf("auth", supabaseAt + 1);
    if (authAt >= 0) return raw.slice(authAt);
    const functionsAt = raw.indexOf("functions", supabaseAt + 1);
    if (functionsAt >= 0) return raw.slice(functionsAt);
    return null;
  }

  let changed = true;
  for (let pass = 0; pass < declarations.length + 2 && changed; pass += 1) {
    changed = false;
    for (const declaration of declarations) {
      const initializer = unwrapDown(declaration.initializer);
      let prefix = null;
      if (isCreateClientCall(initializer)) prefix = [];
      else prefix = canonicalSegments(initializer);
      if (!prefix) continue;
      if (ts.isIdentifier(declaration.name)) {
        if (!aliases.has(declaration.name.text)) {
          aliases.set(declaration.name.text, prefix);
          changed = true;
        }
      } else if (ts.isObjectBindingPattern(declaration.name)) {
        for (const element of declaration.name.elements) {
          if (element.dotDotDotToken || !ts.isIdentifier(element.name)) continue;
          const key = bindingProperty(element);
          if (key && !aliases.has(element.name.text)) {
            aliases.set(element.name.text, [...prefix, key]);
            changed = true;
          }
        }
      }
    }
  }
  return { aliases, canonicalSegments };
}

function nearestScope(node) {
  let current = node.parent;
  while (current) {
    if (ts.isFunctionLike(current)) return current;
    current = current.parent;
  }
  return node.getSourceFile();
}

function declarationName(node) {
  const parent = node.parent;
  if (!parent) return false;
  if (
    (ts.isVariableDeclaration(parent) ||
      ts.isParameter(parent) ||
      ts.isBindingElement(parent) ||
      ts.isFunctionDeclaration(parent) ||
      ts.isFunctionExpression(parent) ||
      ts.isClassDeclaration(parent) ||
      ts.isImportSpecifier(parent) ||
      ts.isImportClause(parent) ||
      ts.isNamespaceImport(parent) ||
      ts.isTypeParameterDeclaration(parent)) &&
    parent.name === node
  ) {
    return true;
  }
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) return true;
  if (
    (ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent)) &&
    parent.name === node
  ) {
    return true;
  }
  return false;
}

function referencesOf(binding, scope, after = binding.end) {
  if (!ts.isIdentifier(binding)) return [];
  const rows = [];
  function visit(node) {
    if (
      ts.isIdentifier(node) &&
      node.text === binding.text &&
      node !== binding &&
      node.getStart() >= after &&
      !declarationName(node)
    ) {
      rows.push(node);
    }
    ts.forEachChild(node, visit);
  }
  visit(scope);
  return rows.sort((a, b) => a.getStart() - b.getStart());
}

function ancestorUntil(node, stop, predicate) {
  let current = node;
  while (current && current !== stop) {
    if (predicate(current)) return current;
    current = current.parent;
  }
  return null;
}

function expressionContains(container, node) {
  return node.getStart() >= container.getStart() && node.end <= container.end;
}

function returnedContainer(node, stop) {
  let current = climbTransparent(node);
  while (current.parent && current.parent !== stop) {
    const parent = current.parent;
    if (ts.isReturnStatement(parent) && parent.expression && expressionContains(parent.expression, current)) {
      return true;
    }
    if (ts.isArrowFunction(parent) && parent.body === current) return true;
    if (
      ts.isObjectLiteralExpression(parent) ||
      ts.isArrayLiteralExpression(parent) ||
      ts.isPropertyAssignment(parent) ||
      ts.isShorthandPropertyAssignment(parent) ||
      ts.isSpreadAssignment(parent) ||
      ts.isConditionalExpression(parent)
    ) {
      current = parent;
      continue;
    }
    break;
  }
  return false;
}

function handlerCallName(call) {
  const name = callName(call.expression);
  const full = propertySegments(call.expression)?.join(".") ?? name;
  if (/^(?:assert|check|ensure|fail|handle|inspect|raise|reject|report|throw|unwrap)/i.test(name)) {
    return name;
  }
  if (/^(?:set|record|capture|track)[A-Za-z0-9_$]*Error$/i.test(name)) return name;
  if (/Promise\.reject$/.test(full)) return full;
  return "";
}

function errorObservation(reference, scope, seen) {
  let current = reference;
  while (current && current !== scope) {
    const parent = current.parent;
    if (!parent) break;
    if (ts.isThrowStatement(parent) || ts.isReturnStatement(parent)) {
      return { kind: "safe", pos: reference.getStart(), node: reference, why: "resolved error is propagated" };
    }
    if (
      (ts.isIfStatement(parent) && expressionContains(parent.expression, current)) ||
      (ts.isWhileStatement(parent) && expressionContains(parent.expression, current)) ||
      (ts.isDoStatement(parent) && expressionContains(parent.expression, current)) ||
      (ts.isForStatement(parent) && parent.condition && expressionContains(parent.condition, current)) ||
      (ts.isSwitchStatement(parent) && expressionContains(parent.expression, current)) ||
      (ts.isConditionalExpression(parent) && expressionContains(parent.condition, current))
    ) {
      return { kind: "safe", pos: reference.getStart(), node: reference, why: "resolved error controls flow" };
    }
    if (ts.isCallExpression(parent) && parent.arguments.some((arg) => expressionContains(arg, current))) {
      const handler = handlerCallName(parent);
      if (handler) {
        return {
          kind: "safe",
          pos: reference.getStart(),
          node: reference,
          why: `resolved error is handed to ${handler}()`,
        };
      }
    }
    if (
      ts.isBinaryExpression(parent) &&
      [
        ts.SyntaxKind.AmpersandAmpersandToken,
        ts.SyntaxKind.BarBarToken,
        ts.SyntaxKind.QuestionQuestionToken,
        ts.SyntaxKind.EqualsEqualsToken,
        ts.SyntaxKind.EqualsEqualsEqualsToken,
        ts.SyntaxKind.ExclamationEqualsToken,
        ts.SyntaxKind.ExclamationEqualsEqualsToken,
      ].includes(parent.operatorToken.kind)
    ) {
      const control = ancestorUntil(parent, scope, (candidate) =>
        ts.isIfStatement(candidate) ||
        ts.isReturnStatement(candidate) ||
        ts.isConditionalExpression(candidate) ||
        ts.isExpressionStatement(candidate),
      );
      if (control) {
        return { kind: "safe", pos: reference.getStart(), node: reference, why: "resolved error is tested" };
      }
    }
    if (
      ts.isVariableDeclaration(parent) &&
      ts.isIdentifier(parent.name) &&
      parent.initializer &&
      expressionContains(parent.initializer, current)
    ) {
      const key = `error:${parent.name.text}:${parent.name.getStart()}`;
      if (seen.has(key)) break;
      seen.add(key);
      return firstErrorUse(parent.name, nearestScope(parent), seen);
    }
    current = parent;
  }
  return {
    kind: "unsafe",
    pos: reference.getStart(),
    node: reference,
    why: "resolved error is read but not acted on",
  };
}

function firstErrorUse(binding, scope, seen = new Set()) {
  const refs = referencesOf(binding, scope);
  if (!refs.length) {
    return { kind: "unsafe", pos: binding.getStart(), why: `\`${binding.text}\` is never inspected` };
  }
  for (const ref of refs) {
    const event = errorObservation(ref, scope, seen);
    if (event.kind === "safe") return event;
  }
  return errorObservation(refs[0], scope, seen);
}

function firstBindingReference(name, scope) {
  if (ts.isIdentifier(name)) return referencesOf(name, scope)[0] ?? null;
  let first = null;
  function visit(node) {
    if (ts.isIdentifier(node)) {
      const candidate = firstBindingReference(node, scope);
      if (candidate && (!first || candidate.getStart() < first.getStart())) first = candidate;
    }
    else ts.forEachChild(node, visit);
  }
  visit(name);
  return first;
}

function shareDecisionBoundary(left, right, scope) {
  if (!left || !right) return false;
  let current = left;
  while (current && current !== scope) {
    if (
      (ts.isReturnStatement(current) && current.expression) ||
      (ts.isIfStatement(current) && current.expression) ||
      (ts.isWhileStatement(current) && current.expression) ||
      (ts.isDoStatement(current) && current.expression) ||
      (ts.isForStatement(current) && current.condition) ||
      (ts.isSwitchStatement(current) && current.expression) ||
      ts.isConditionalExpression(current)
    ) {
      const expression = current.expression ?? current.condition;
      if (expression && expressionContains(expression, left) && expressionContains(expression, right)) {
        return true;
      }
    }
    current = current.parent;
  }
  return false;
}

function bindingResultEvent(name, scope, context, mode, seen) {
  if (ts.isObjectBindingPattern(name)) {
    const errorElements = name.elements.filter((element) => bindingProperty(element) === "error");
    if (!errorElements.length) {
      return { kind: "unsafe", pos: name.getStart(), why: "destructures data without `error`" };
    }
    const observations = errorElements.map((element) => {
      if (!ts.isIdentifier(element.name)) {
        return { kind: "unsafe", pos: element.getStart(), why: "nested error binding is not inspectable" };
      }
      return firstErrorUse(element.name, scope, seen);
    });
    const safe = observations.filter((event) => event.kind === "safe").sort((a, b) => a.pos - b.pos)[0];
    if (!safe) return observations[0];
    const firstDataNode = name.elements
        .filter((element) => bindingProperty(element) !== "error")
        .map((element) => firstBindingReference(element.name, scope))
        .filter(Boolean)
        .sort((a, b) => a.getStart() - b.getStart())[0] ?? null;
    if (
      firstDataNode &&
      firstDataNode.getStart() < safe.pos &&
      !shareDecisionBoundary(firstDataNode, safe.node, scope)
    ) {
      return {
        kind: "unsafe",
        pos: firstDataNode.getStart(),
        why: "resolved data is used before `error` is checked",
      };
    }
    return safe;
  }
  if (ts.isIdentifier(name)) return identifierResultEvent(name, scope, context, mode, seen);
  return { kind: "unsafe", pos: name.getStart(), why: "array binding discards the named `error` field" };
}

function isThenCall(node, method) {
  return (
    ts.isCallExpression(node) &&
    (ts.isPropertyAccessExpression(node.expression) || ts.isElementAccessExpression(node.expression)) &&
    propertyName(node.expression) === method
  );
}

function promiseCallback(call) {
  const callback = call.arguments[0];
  return callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback)) ? callback : null;
}

function callbackReturnsBinding(callback, binding) {
  if (!ts.isIdentifier(binding)) return false;
  if (!ts.isBlock(callback.body)) {
    const body = unwrapDown(callback.body);
    return ts.isIdentifier(body) && body.text === binding.text;
  }
  let returned = false;
  function visit(node) {
    if (ts.isReturnStatement(node) && node.expression) {
      const value = unwrapDown(node.expression);
      if (ts.isIdentifier(value) && value.text === binding.text) returned = true;
    }
    ts.forEachChild(node, visit);
  }
  visit(callback.body);
  return returned;
}

function thenResultEvent(call, context, mode, seen) {
  const callback = promiseCallback(call);
  if (!callback || callback.parameters.length === 0) {
    return { kind: "unsafe", pos: call.getStart(), why: ".then() ignores the complete resolved result" };
  }
  const parameter = callback.parameters[0].name;
  const event = bindingResultEvent(parameter, callback, context, "then", seen);
  if (event.kind === "safe" && event.why !== "complete result is returned") return event;
  if (callbackReturnsBinding(callback, parameter)) {
    return resultExpressionEvent(call, context, mode, seen);
  }
  return event.kind === "safe"
    ? event
    : { kind: "unsafe", pos: event.pos, why: ".then() consumes data without observing `error`" };
}

function resultReferenceEvent(reference, scope, context, mode, seen) {
  let current = climbTransparent(reference);
  const parent = current.parent;
  if (!parent) return { kind: "unsafe", pos: reference.getStart(), why: "result has no observable consumer" };

  if (
    (ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) &&
    parent.expression === current
  ) {
    const name = propertyName(parent);
    if (name === "error") return errorObservation(parent, scope, seen);
    if (name === "catch" || name === "finally") {
      if (ts.isCallExpression(parent.parent) && parent.parent.expression === parent) {
        return resultExpressionEvent(parent.parent, context, mode, seen);
      }
    }
    if (name === "then" && ts.isCallExpression(parent.parent) && parent.parent.expression === parent) {
      return thenResultEvent(parent.parent, context, mode, seen);
    }
    return { kind: "unsafe", pos: parent.getStart(), why: `projects .${name ?? "?"} before checking error` };
  }
  if (returnedContainer(current, scope)) {
    return mode === "then"
      ? { kind: "passthrough", pos: current.getStart(), why: "complete result passes through .then()" }
      : { kind: "safe", pos: current.getStart(), why: "complete result is returned" };
  }
  if (
    ts.isVariableDeclaration(parent) &&
    parent.initializer &&
    expressionContains(parent.initializer, current)
  ) {
    return bindingResultEvent(parent.name, nearestScope(parent), context, mode, seen);
  }
  if (
    ts.isBinaryExpression(parent) &&
    parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    expressionContains(parent.right, current) &&
    ts.isIdentifier(parent.left)
  ) {
    return identifierResultEvent(parent.left, nearestScope(parent), context, mode, seen);
  }
  if (ts.isCallExpression(parent) && parent.arguments.some((arg) => expressionContains(arg, current))) {
    const handler = handlerCallName(parent);
    if (handler) {
      return { kind: "safe", pos: current.getStart(), why: `complete result is handed to ${handler}()` };
    }
  }
  return { kind: "unsafe", pos: current.getStart(), why: "complete result is discarded" };
}

function identifierResultEvent(binding, scope, context, mode, seen = new Set()) {
  const key = `result:${binding.text}:${binding.getStart()}:${mode}`;
  if (seen.has(key)) {
    return { kind: "unsafe", pos: binding.getStart(), why: "cyclic result alias is never inspected" };
  }
  seen.add(key);
  const refs = referencesOf(binding, scope);
  if (!refs.length) {
    return { kind: "unsafe", pos: binding.getStart(), why: `\`${binding.text}\` is never inspected` };
  }
  const events = refs.map((ref) => resultReferenceEvent(ref, scope, context, mode, seen));
  const firstUnsafe = events.filter((event) => event.kind === "unsafe").sort((a, b) => a.pos - b.pos)[0];
  const firstSafe = events.filter((event) => event.kind === "safe").sort((a, b) => a.pos - b.pos)[0];
  const firstPass = events.filter((event) => event.kind === "passthrough").sort((a, b) => a.pos - b.pos)[0];
  if (firstSafe && (!firstUnsafe || firstSafe.pos <= firstUnsafe.pos)) return firstSafe;
  if (firstUnsafe) return firstUnsafe;
  return firstPass ?? { kind: "unsafe", pos: binding.getStart(), why: "result is not observed" };
}

function resultExpressionEvent(origin, context, mode = "normal", seen = new Set()) {
  let current = climbTransparent(origin);
  const parent = current.parent;
  if (!parent) return { kind: "unsafe", pos: current.getStart(), why: "result has no consumer" };

  if (ts.isReturnStatement(parent) && parent.expression && expressionContains(parent.expression, current)) {
    return mode === "then"
      ? { kind: "passthrough", pos: current.getStart(), why: "complete result passes through .then()" }
      : { kind: "safe", pos: current.getStart(), why: "complete result is returned" };
  }
  if (ts.isArrowFunction(parent) && parent.body === current) {
    return mode === "then"
      ? { kind: "passthrough", pos: current.getStart(), why: "complete result passes through .then()" }
      : { kind: "safe", pos: current.getStart(), why: "complete result is returned by an adapter" };
  }
  if (
    ts.isVariableDeclaration(parent) &&
    parent.initializer &&
    expressionContains(parent.initializer, current)
  ) {
    return bindingResultEvent(parent.name, nearestScope(parent), context, mode, seen);
  }
  if (
    ts.isBinaryExpression(parent) &&
    parent.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    expressionContains(parent.right, current) &&
    ts.isIdentifier(parent.left)
  ) {
    return identifierResultEvent(parent.left, nearestScope(parent), context, mode, seen);
  }
  if (
    (ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) &&
    parent.expression === current
  ) {
    const name = propertyName(parent);
    if (name === "error") return errorObservation(parent, nearestScope(parent), seen);
    if ((name === "catch" || name === "finally") && isThenCall(parent.parent, name)) {
      return resultExpressionEvent(parent.parent, context, mode, seen);
    }
    if (name === "then" && isThenCall(parent.parent, "then")) {
      return thenResultEvent(parent.parent, context, mode, seen);
    }
    return { kind: "unsafe", pos: parent.getStart(), why: `projects .${name ?? "?"} before checking error` };
  }
  if (returnedContainer(current, nearestScope(current))) {
    return mode === "then"
      ? { kind: "passthrough", pos: current.getStart(), why: "complete result passes through .then()" }
      : { kind: "safe", pos: current.getStart(), why: "complete result is returned" };
  }
  if (ts.isCallExpression(parent) && parent.arguments.some((arg) => expressionContains(arg, current))) {
    const handler = handlerCallName(parent);
    if (handler) {
      return { kind: "safe", pos: current.getStart(), why: `complete result is handed to ${handler}()` };
    }
  }
  return { kind: "unsafe", pos: current.getStart(), why: "resolved result is discarded" };
}

function canonicalMethod(call, aliases) {
  const path = aliases.canonicalSegments(call.expression);
  if (!path?.length) return null;
  const method = path.join(".");
  if (INVENTORY_PATHS.has(method)) return { method, relevant: true };
  if (NON_RESULT_AUTH_METHODS.has(method)) return { method, relevant: false };
  if (path[0] === "auth") return { method, relevant: false, unknown: true };
  if (method === "functions.invoke") return { method, relevant: true };
  if (path[0] === "functions") return { method, relevant: false, unknown: true };
  return null;
}

function normaliseCall(text) {
  return text.replace(/\s+/g, " ").trim();
}

function siteIdentity(row) {
  return `${row.file}:${row.line}:${row.column}:${row.method}:${row.fingerprint}`;
}

export function scanBrowserSource(file, source, surface = "fixture") {
  const ast = parseSource(file, source);
  const aliases = buildAliases(ast);
  const calls = [];
  const unknownMethods = [];
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const canonical = canonicalMethod(node, aliases);
      if (canonical?.unknown) {
        const location = ast.getLineAndCharacterOfPosition(node.getStart(ast));
        unknownMethods.push({
          file,
          line: location.line + 1,
          column: location.character + 1,
          method: canonical.method,
        });
      } else if (canonical?.relevant) {
        const location = ast.getLineAndCharacterOfPosition(node.getStart(ast));
        const event = resultExpressionEvent(node, { ast, aliases });
        const callText = normaliseCall(node.getText(ast));
        const row = {
          surface,
          file,
          line: location.line + 1,
          column: location.character + 1,
          method: canonical.method,
          verdict: event.kind === "safe" ? "OBSERVED" : "UNCHECKED",
          why: event.why,
          fingerprint: sha256(callText).slice(0, 16),
        };
        row.identity = siteIdentity(row);
        calls.push(row);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return { calls, unknownMethods };
}

function scanSurface(surfaceName) {
  const absoluteFiles = listSurfaceSources(surfaceName);
  const calls = [];
  const unknownMethods = [];
  for (const absolute of absoluteFiles) {
    const file = displayPath(absolute);
    const result = scanBrowserSource(file, readFileSync(absolute, "utf8"), surfaceName);
    calls.push(...result.calls);
    unknownMethods.push(...result.unknownMethods);
  }
  return {
    source_files: absoluteFiles.length,
    call_sites: calls.length,
    observed: calls.filter((row) => row.verdict === "OBSERVED"),
    unchecked: calls.filter((row) => row.verdict === "UNCHECKED"),
    unknown_methods: unknownMethods,
  };
}

function exactKeys(value, expected, label) {
  assert.ok(value && typeof value === "object" && !Array.isArray(value), `${label} must be an object`);
  assert.deepEqual(Object.keys(value).sort(), [...expected].sort(), `${label} has missing or unknown keys`);
}

function integerAtLeast(value, minimum, label) {
  assert.ok(Number.isInteger(value) && value >= minimum, `${label} must be an integer >= ${minimum}`);
}

export function parseBaseline(text) {
  let baseline;
  try {
    baseline = JSON.parse(text);
  } catch (error) {
    throw new Error(`baseline is not valid JSON: ${error.message}`);
  }
  exactKeys(
    baseline,
    ["schema_version", "clause", "inventory_sha256", "note", "surfaces"],
    "baseline",
  );
  assert.equal(baseline.schema_version, 1, "baseline schema_version must be 1");
  assert.equal(baseline.clause, CLAUSE, `baseline clause must be ${CLAUSE}`);
  assert.equal(
    baseline.inventory_sha256,
    INVENTORY_SHA256,
    "baseline inventory_sha256 does not match the detector method inventory",
  );
  assert.equal(typeof baseline.note, "string", "baseline note must be a string");
  exactKeys(baseline.surfaces, SURFACE_NAMES, "baseline.surfaces");
  for (const surfaceName of SURFACE_NAMES) {
    const surface = baseline.surfaces[surfaceName];
    exactKeys(
      surface,
      ["minimum_source_files", "minimum_call_sites", "unchecked_sites"],
      `baseline.surfaces.${surfaceName}`,
    );
    integerAtLeast(surface.minimum_source_files, 1, `${surfaceName}.minimum_source_files`);
    integerAtLeast(surface.minimum_call_sites, 0, `${surfaceName}.minimum_call_sites`);
    assert.ok(Array.isArray(surface.unchecked_sites), `${surfaceName}.unchecked_sites must be an array`);
    const identities = new Set();
    let previous = "";
    for (const [index, site] of surface.unchecked_sites.entries()) {
      const label = `${surfaceName}.unchecked_sites[${index}]`;
      exactKeys(site, ["identity", "file", "line", "column", "method", "fingerprint"], label);
      assert.equal(typeof site.file, "string", `${label}.file must be a string`);
      assert.ok(
        site.file.startsWith(`apps/${surfaceName}/src/`),
        `${label}.file belongs to another surface`,
      );
      integerAtLeast(site.line, 1, `${label}.line`);
      integerAtLeast(site.column, 1, `${label}.column`);
      assert.ok(INVENTORY_PATHS.has(site.method), `${label}.method is outside the inventory`);
      assert.match(site.fingerprint, /^[0-9a-f]{16}$/, `${label}.fingerprint is malformed`);
      assert.equal(site.identity, siteIdentity(site), `${label}.identity is not source-bound`);
      assert.ok(!identities.has(site.identity), `${label}.identity is duplicated`);
      assert.ok(site.identity > previous, `${surfaceName}.unchecked_sites must be identity-sorted`);
      identities.add(site.identity);
      previous = site.identity;
    }
  }
  return baseline;
}

function baselineSite(row) {
  return {
    identity: row.identity,
    file: row.file,
    line: row.line,
    column: row.column,
    method: row.method,
    fingerprint: row.fingerprint,
  };
}

function proposedBaseline(report) {
  return {
    schema_version: 1,
    clause: CLAUSE,
    inventory_sha256: report.inventory_sha256,
    note:
      "Per-surface source and call corpora are independently floored; exact source-bound unchecked identities may only decrease. A call floor may contract only through the guarded --update derivation after a zero-debt, known-inventory scan. Reviewed call centralizations and NestJS boundary migrations are recorded in docs/audit/findings/verification-log.md; a shrinking call inventory does not certify replacement product behavior or browser-session conformance.",
    surfaces: Object.fromEntries(
      SURFACE_NAMES.map((surfaceName) => [
        surfaceName,
        {
          minimum_source_files: report.surfaces[surfaceName].source_files,
          minimum_call_sites: report.surfaces[surfaceName].call_sites,
          unchecked_sites: report.surfaces[surfaceName].unchecked
            .map(baselineSite)
            .sort((a, b) => (a.identity < b.identity ? -1 : a.identity > b.identity ? 1 : 0)),
        },
      ]),
    ),
  };
}

function compareToBaseline(report, baseline) {
  const failures = [];
  const changes = {};
  for (const surfaceName of SURFACE_NAMES) {
    const live = report.surfaces[surfaceName];
    const expected = baseline.surfaces[surfaceName];
    if (live.source_files < expected.minimum_source_files) {
      failures.push(
        `${surfaceName} production corpus shrank: ${live.source_files} < ${expected.minimum_source_files} files`,
      );
    }
    if (live.call_sites < expected.minimum_call_sites) {
      failures.push(
        `${surfaceName} relevant call corpus shrank: ${live.call_sites} < ${expected.minimum_call_sites} sites`,
      );
    }
    // A relevant call may not appear silently, even an observed one: growth is
    // recorded through --update so a zero population stays a reviewed fact.
    if (live.call_sites > expected.minimum_call_sites) {
      failures.push(
        `${surfaceName} relevant call corpus grew: ${live.call_sites} > ${expected.minimum_call_sites} sites; record it with --update`,
      );
    }
    if (live.unknown_methods.length) {
      for (const site of live.unknown_methods) {
        failures.push(
          `${site.file}:${site.line}:${site.column}: unclassified Supabase method ${site.method}()`,
        );
      }
    }
    const current = new Set(live.unchecked.map((site) => site.identity));
    const allowed = new Set(expected.unchecked_sites.map((site) => site.identity));
    const added = [...current].filter((identity) => !allowed.has(identity)).sort();
    const resolved = [...allowed].filter((identity) => !current.has(identity)).sort();
    if (added.length) {
      failures.push(`${surfaceName} has ${added.length} new unchecked source-bound site(s):\n  ${added.join("\n  ")}`);
    }
    if (resolved.length) {
      failures.push(
        `${surfaceName} resolved/moved ${resolved.length} baseline site(s); tighten with --update:\n  ${resolved.join("\n  ")}`,
      );
    }
    changes[surfaceName] = { added, resolved };
  }
  return { failures, changes };
}

/**
 * Build the next ratchet without turning intentional call centralization into a
 * general-purpose floor escape hatch. A contraction is accepted only from the
 * same live scan that proves the source corpus did not shrink, every relevant
 * call observes its resolved error, every SDK spelling is known, and the
 * method inventory digest recomputes exactly.
 */
/**
 * A source-file floor may contract only by files that a named, reviewed git
 * revision holds and HEAD no longer holds (`--reviewed-deletions REV`). The
 * shrink must be fully explained by those deletions, and the same live scan
 * must hold zero debt with the exact method inventory. Returns the surfaces
 * whose floor contraction is explained; any unexplained shrink still fails.
 */
export function explainedSourceContractions(report, baseline, reviewedDeletions) {
  const explained = [];
  for (const name of SURFACE_NAMES) {
    const live = report.surfaces[name].source_files;
    const floor = baseline.surfaces[name].minimum_source_files;
    if (live >= floor) continue;
    const deleted = reviewedDeletions?.surfaces?.[name] ?? [];
    if (!reviewedDeletions || live + deleted.length < floor) continue;
    explained.push(name);
  }
  return explained;
}

export function deriveUpdatedBaseline(report, baseline, comparison, reviewedDeletions = null, note = null) {
  const explainedSources = explainedSourceContractions(report, baseline, reviewedDeletions);
  const contractions = SURFACE_NAMES.filter(
    (name) =>
      report.surfaces[name].call_sites <
      baseline.surfaces[name].minimum_call_sites,
  );
  if (contractions.length > 0) {
    const rejected = [];
    for (const name of SURFACE_NAMES) {
      const live = report.surfaces[name];
      const expected = baseline.surfaces[name];
      if (
        live.source_files < expected.minimum_source_files &&
        !explainedSources.includes(name)
      ) {
        rejected.push(
          `${name} source-file floor shrank (${live.source_files} < ${expected.minimum_source_files})`,
        );
      }
      if (comparison.changes[name].added.length > 0) {
        rejected.push(`${name} has new unchecked additions`);
      }
      if (live.unknown_methods.length > 0) {
        rejected.push(`${name} has unknown SDK method spellings`);
      }
      if (live.unchecked.length > 0) {
        rejected.push(`${name} unchecked call sites remain`);
      }
    }
    const recomputedInventory = inventorySha256(report.inventory);
    if (
      recomputedInventory === null ||
      recomputedInventory !== report.inventory_sha256 ||
      recomputedInventory !== INVENTORY_SHA256
    ) {
      rejected.push(
        "the live SDK method inventory does not match its recomputed content digest",
      );
    }
    if (rejected.length > 0) {
      throw new Error(
        "refusing to rederive a contracted call-site floor:\n  " +
          rejected.join("\n  "),
      );
    }
  }

  if (explainedSources.length > 0) {
    const rejected = [];
    for (const name of SURFACE_NAMES) {
      const live = report.surfaces[name];
      if (comparison.changes[name].added.length > 0) {
        rejected.push(`${name} has new unchecked additions`);
      }
      if (live.unknown_methods.length > 0) {
        rejected.push(`${name} has unknown SDK method spellings`);
      }
      if (live.unchecked.length > 0) {
        rejected.push(`${name} unchecked call sites remain`);
      }
    }
    const recomputed = inventorySha256(report.inventory);
    if (
      recomputed === null ||
      recomputed !== report.inventory_sha256 ||
      recomputed !== INVENTORY_SHA256
    ) {
      rejected.push(
        "the live SDK method inventory does not match its recomputed content digest",
      );
    }
    if (rejected.length > 0) {
      throw new Error(
        "refusing to contract a source-file floor by reviewed deletions:\n  " +
          rejected.join("\n  "),
      );
    }
  }

  const additions = SURFACE_NAMES.flatMap(
    (name) => comparison.changes[name].added,
  );
  const nonRatchetFailures = comparison.failures.filter(
    (failure) =>
      !failure.includes("resolved/moved") &&
      !failure.includes("relevant call corpus shrank") &&
      !failure.includes("relevant call corpus grew") &&
      !explainedSources.some((name) =>
        failure.startsWith(`${name} production corpus shrank:`),
      ),
  );
  if (additions.length > 0 || nonRatchetFailures.length > 0) {
    throw new Error(
      "refusing to widen the baseline:\n" + comparison.failures.join("\n"),
    );
  }

  const next = proposedBaseline(report);
  // The reviewed note travels with the baseline; --note replaces it.
  next.note = note ?? baseline.note;
  for (const name of SURFACE_NAMES) {
    next.surfaces[name].minimum_source_files = explainedSources.includes(name)
      ? report.surfaces[name].source_files
      : Math.max(
          baseline.surfaces[name].minimum_source_files,
          report.surfaces[name].source_files,
        );
    next.surfaces[name].minimum_call_sites = contractions.includes(name)
      ? report.surfaces[name].call_sites
      : Math.max(
          baseline.surfaces[name].minimum_call_sites,
          report.surfaces[name].call_sites,
        );
  }
  return next;
}

function git(args) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
}

/**
 * Production sources each surface held at REV and HEAD no longer holds. REV
 * must be an ancestor of HEAD and both surface trees must match HEAD exactly,
 * so every counted deletion is a committed, reviewable git change.
 */
export function reviewedDeletionsSince(rev) {
  const commit = git(["rev-parse", "--verify", `${rev}^{commit}`]).trim();
  try {
    git(["merge-base", "--is-ancestor", commit, "HEAD"]);
  } catch {
    throw new Error(`--reviewed-deletions ${rev} is not an ancestor of HEAD`);
  }
  const roots = SURFACE_NAMES.map((name) => relative(ROOT, SURFACES[name]));
  const dirty = git(["status", "--porcelain", "--untracked-files=all", "--", ...roots]).trim();
  if (dirty) {
    throw new Error("--reviewed-deletions requires surface trees identical to HEAD");
  }
  const surfaces = {};
  for (const name of SURFACE_NAMES) {
    const root = relative(ROOT, SURFACES[name]);
    const then = git(["ls-tree", "-r", "--name-only", commit, "--", root])
      .split("\n")
      .filter(Boolean);
    const now = new Set(
      git(["ls-tree", "-r", "--name-only", "HEAD", "--", root]).split("\n").filter(Boolean),
    );
    surfaces[name] = then
      .filter((path) => !now.has(path))
      .filter((path) => isBrowserProductionSource(join(ROOT, path)))
      .sort();
  }
  return { rev: commit, surfaces };
}

function scanRepository() {
  const inventory = Object.fromEntries(
    Object.entries(METHOD_INVENTORY).map(([key, values]) => [key, [...values]]),
  );
  const surfaces = Object.fromEntries(SURFACE_NAMES.map((name) => [name, scanSurface(name)]));
  return {
    clause: CLAUSE,
    inventory_sha256: inventorySha256(inventory),
    inventory,
    surfaces,
  };
}

function publicReport(report, comparison = null, status = "PASS") {
  return {
    schema_version: 1,
    clause: CLAUSE,
    status,
    inventory_sha256: report.inventory_sha256,
    inventory: report.inventory,
    surfaces: Object.fromEntries(
      SURFACE_NAMES.map((name) => {
        const surface = report.surfaces[name];
        return [
          name,
          {
            source_files: surface.source_files,
            call_sites: surface.call_sites,
            observed: surface.observed.length,
            unchecked: surface.unchecked.map(baselineSite),
            unknown_methods: surface.unknown_methods,
            baseline_changes: comparison?.changes[name] ?? { added: [], resolved: [] },
          },
        ];
      }),
    ),
    failures: comparison?.failures ?? [],
  };
}

function writeEvidence(path, value) {
  const absolute = resolve(path);
  mkdirSync(dirname(absolute), { recursive: true });
  writeFileSync(absolute, `${JSON.stringify(value, null, 2)}\n`, { flag: "wx" });
}

function fixture(source) {
  return scanBrowserSource("fixture.ts", source).calls;
}

export function runSelfTests() {
  const one = (source) => {
    const rows = fixture(source);
    assert.equal(rows.length, 1, source);
    return rows[0];
  };

  assert.equal(
    one("async function f(){ const { data, error } = await supabase.auth.getUser(); if (error) throw error; return data; }").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("async function f(){ const result = await supabase.auth.refreshSession(); if (result.error) return null; return result.data; }").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("async function f(){ const first = await supabase.functions.invoke('x'); const next = first; if (next.error) throw next.error; return next.data; }").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("async function adapter(){ return await supabase.functions.invoke('x'); }").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("const adapter = () => supabase.auth.getSession();").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("async function adapter(){ const result = await supabase.auth.getSession(); return result; }").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("async function adapter(){ return supabase.functions.invoke('x').catch(() => fallback); }").verdict,
    "OBSERVED",
    "a complete resolved result remains visible to the adapter caller",
  );
  assert.equal(
    one("function f(){ return supabase.auth.getUser().then((result) => { if (result.error) throw result.error; return result.data; }); }").verdict,
    "OBSERVED",
  );
  assert.equal(
    one("async function f(){ const auth = supabase.auth; const { getUser } = auth; const result = await getUser(); if (result.error) throw result.error; }").verdict,
    "OBSERVED",
    "Auth namespace and method aliases remain in the inventory",
  );

  assert.equal(
    one("async function f(){ await supabase.auth.refreshSession(); }").verdict,
    "UNCHECKED",
  );
  assert.equal(
    one("async function f(){ const { data } = await supabase.auth.getSession(); return data; }").verdict,
    "UNCHECKED",
  );
  assert.equal(
    one("async function f(){ const { data, error } = await supabase.auth.getSession(); use(data); if (error) throw error; }").verdict,
    "UNCHECKED",
    "success data cannot be consumed before the resolved error check",
  );
  assert.equal(
    one("async function f(){ const { error } = await supabase.auth.signOut(); }").verdict,
    "UNCHECKED",
  );
  assert.equal(
    one("async function f(){ return (await supabase.auth.getUser()).data; }").verdict,
    "UNCHECKED",
  );
  assert.equal(
    one("async function f(){ await supabase.functions.invoke('meter').catch(reportRejection); }").verdict,
    "UNCHECKED",
    "a rejection-only catch does not observe a fulfilled { error }",
  );
  assert.equal(
    one("async function f(){ try { await supabase.auth.signOut(); } catch (error) { report(error); } }").verdict,
    "UNCHECKED",
    "surrounding try/catch does not observe a fulfilled { error }",
  );
  assert.equal(
    one("async function f(){ const result = await supabase.functions.invoke('meter').catch(reportRejection); if (result.error) throw result.error; }").verdict,
    "OBSERVED",
    "a rejection handler is compatible only when the fulfilled result is separately checked",
  );
  assert.equal(
    one("function f(){ return supabase.functions.invoke('meter').then(({ data }) => data).catch(reportRejection); }").verdict,
    "UNCHECKED",
  );

  const trigger = "async function handler(){ const result = await supabase.auth.getUser(); if (result.error) throw result.error; return result.data; }";
  const mutatedDiscard = trigger.replace("const result = ", "").replace(" if (result.error) throw result.error; return result.data;", "");
  assert.equal(one(trigger).verdict, "OBSERVED");
  assert.equal(one(mutatedDiscard).verdict, "UNCHECKED");
  const mutatedDataOnly = trigger.replace(
    "const result = await supabase.auth.getUser(); if (result.error) throw result.error; return result.data;",
    "const { data } = await supabase.auth.getUser(); return data;",
  );
  assert.equal(one(mutatedDataOnly).verdict, "UNCHECKED");

  const inventoryFixture = Object.entries(METHOD_INVENTORY)
    .flatMap(([namespace, methods]) => methods.map((method) => `void supabase.${namespace}.${method}();`))
    .join("\n")
    .replaceAll("supabase.auth.", "supabase.auth.")
    .replaceAll("supabase.functions.", "supabase.functions.");
  const inventoryRows = fixture(inventoryFixture);
  assert.equal(inventoryRows.length, INVENTORY_PATHS.size, "every inventoried spelling must be detected");
  assert.equal(
    scanBrowserSource("fixture.ts", "supabase.auth.onAuthStateChange(listener);").calls.length,
    0,
  );
  assert.deepEqual(
    scanBrowserSource("fixture.ts", "supabase.auth.futureResultMethod();").unknownMethods.map((row) => row.method),
    ["auth.futureResultMethod"],
  );

  assert.equal(isBrowserProductionSource("apps/portal/src/page.tsx"), true);
  assert.equal(isBrowserProductionSource("apps/marketing/src/latest-testimonials.tsx"), true);
  assert.equal(isBrowserProductionSource("apps/portal/src/page.test.tsx"), false);
  assert.equal(isBrowserProductionSource("apps/portal/src/tests/page.tsx"), false);
  assert.equal(isBrowserProductionSource("apps/portal/src/integrations/supabase/client.ts"), false);
  assert.equal(isBrowserProductionSource("apps/portal/src/integrations/supabase/types.ts"), false);
  assert.equal(isBrowserProductionSource("apps/marketing/.next/server/page.js"), false);

  const valid = {
    schema_version: 1,
    clause: CLAUSE,
    inventory_sha256: INVENTORY_SHA256,
    note: "fixture",
    surfaces: {
      portal: { minimum_source_files: 1, minimum_call_sites: 1, unchecked_sites: [] },
      marketing: { minimum_source_files: 1, minimum_call_sites: 0, unchecked_sites: [] },
    },
  };
  assert.doesNotThrow(() => parseBaseline(JSON.stringify(valid)));
  for (const malformed of [
    "",
    "{}",
    JSON.stringify({ ...valid, inventory_sha256: "0".repeat(64) }),
    JSON.stringify({ ...valid, surfaces: { portal: valid.surfaces.portal } }),
    JSON.stringify({
      ...valid,
      surfaces: { ...valid.surfaces, portal: { ...valid.surfaces.portal, minimum_source_files: 0 } },
    }),
  ]) {
    assert.throws(() => parseBaseline(malformed));
  }
  assert.throws(
    () => readBaseline("scripts/.definitely-missing-browser-resolved-errors-baseline"),
    /missing or malformed baseline/,
  );

  const fakeReport = {
    surfaces: {
      portal: { source_files: 9, call_sites: 4, unchecked: [], unknown_methods: [] },
      marketing: { source_files: 7, call_sites: 0, unchecked: [], unknown_methods: [] },
    },
  };
  const floored = structuredClone(valid);
  floored.surfaces.portal.minimum_source_files = 10;
  floored.surfaces.marketing.minimum_source_files = 8;
  const compared = compareToBaseline(fakeReport, floored);
  assert.ok(
    compared.failures.some((failure) => failure.startsWith("portal relevant call corpus grew: 4 > 1")),
    "a new relevant call, even an observed one, may not appear silently",
  );
  assert.ok(!compared.failures.some((failure) => failure.startsWith("marketing relevant call corpus")));
  assert.ok(compared.failures.some((failure) => failure.startsWith("portal production corpus shrank")));
  assert.ok(compared.failures.some((failure) => failure.startsWith("marketing production corpus shrank")));

  const checked = one(trigger);
  const unchecked = one(mutatedDataOnly);
  const identityBaseline = structuredClone(valid);
  identityBaseline.surfaces.portal.unchecked_sites = [baselineSite(checked)];
  const identityReport = {
    surfaces: {
      portal: {
        source_files: 1,
        call_sites: 1,
        unchecked: [unchecked],
        unknown_methods: [],
      },
      marketing: { source_files: 1, call_sites: 0, unchecked: [], unknown_methods: [] },
    },
  };
  const identityComparison = compareToBaseline(identityReport, identityBaseline);
  assert.equal(identityComparison.changes.portal.added.length, 1);
  assert.equal(identityComparison.changes.portal.resolved.length, 1);
  assert.deepEqual(identityComparison.changes.marketing, { added: [], resolved: [] });

  const contractionBaseline = structuredClone(valid);
  contractionBaseline.surfaces.portal.minimum_call_sites = 2;
  const cleanContractionReport = {
    clause: CLAUSE,
    inventory: structuredClone(METHOD_INVENTORY_DOCUMENT),
    inventory_sha256: INVENTORY_SHA256,
    surfaces: {
      portal: {
        source_files: 1,
        call_sites: 1,
        observed: [checked],
        unchecked: [],
        unknown_methods: [],
      },
      marketing: {
        source_files: 1,
        call_sites: 0,
        observed: [],
        unchecked: [],
        unknown_methods: [],
      },
    },
  };
  const derive = (report, baseline = contractionBaseline) =>
    deriveUpdatedBaseline(report, baseline, compareToBaseline(report, baseline));
  assert.equal(
    derive(cleanContractionReport).surfaces.portal.minimum_call_sites,
    1,
    "a same-scan, zero-debt centralization may rederive the call floor",
  );
  assert.equal(derive(cleanContractionReport).note, "fixture", "--update keeps the reviewed note");
  assert.equal(
    deriveUpdatedBaseline(
      cleanContractionReport,
      contractionBaseline,
      compareToBaseline(cleanContractionReport, contractionBaseline),
      null,
      "zero since ADR-005",
    ).note,
    "zero since ADR-005",
    "--note replaces the reviewed note",
  );
  const zeroBaseline = structuredClone(valid);
  zeroBaseline.surfaces.portal.minimum_call_sites = 0;
  const grown = compareToBaseline(cleanContractionReport, zeroBaseline);
  assert.ok(
    grown.failures.some((failure) => failure.startsWith("portal relevant call corpus grew: 1 > 0")),
    "a checked call on a zero-population surface is population drift",
  );
  assert.equal(
    deriveUpdatedBaseline(cleanContractionReport, zeroBaseline, grown).surfaces.portal.minimum_call_sites,
    1,
    "--update records growth by raising the floor",
  );

  const shrunkenSources = structuredClone(cleanContractionReport);
  shrunkenSources.surfaces.portal.source_files = 0;
  assert.throws(
    () => derive(shrunkenSources),
    /source-file floor shrank/,
    "a source-corpus contraction must never rederive the call floor",
  );

  // Reviewed deletions (INV-CONC-005): a source floor contracts only by files a
  // named ancestor held and HEAD lost, with zero debt and the exact inventory.
  const deriveReviewed = (report, reviewed, baseline = contractionBaseline) =>
    deriveUpdatedBaseline(report, baseline, compareToBaseline(report, baseline), reviewed);
  const oneDeletion = { rev: "r", surfaces: { portal: ["apps/portal/src/gone.ts"], marketing: [] } };
  const explainedNext = deriveReviewed(shrunkenSources, oneDeletion);
  assert.equal(
    explainedNext.surfaces.portal.minimum_source_files,
    0,
    "a shrink fully explained by reviewed deletions rederives the source floor",
  );
  assert.equal(explainedNext.surfaces.portal.minimum_call_sites, 1);
  assert.equal(explainedNext.surfaces.marketing.minimum_source_files, 1);
  assert.throws(
    () => deriveReviewed(shrunkenSources, { rev: "r", surfaces: { portal: [], marketing: [] } }),
    /source-file floor shrank/,
    "a shrink with no reviewed deletion still fails",
  );
  const twoShort = structuredClone(shrunkenSources);
  const twoFloor = structuredClone(contractionBaseline);
  twoFloor.surfaces.portal.minimum_source_files = 2;
  assert.throws(
    () => deriveReviewed(twoShort, oneDeletion, twoFloor),
    /source-file floor shrank/,
    "deletions that explain only part of the shrink do not contract the floor",
  );
  const sameCallsShrunk = structuredClone(shrunkenSources);
  sameCallsShrunk.surfaces.portal.call_sites = 2;
  const noCallBaseline = structuredClone(contractionBaseline);
  assert.equal(
    deriveReviewed(sameCallsShrunk, oneDeletion, noCallBaseline).surfaces.portal.minimum_source_files,
    0,
    "an explained source shrink with no call contraction rederives the source floor",
  );
  assert.throws(
    () => deriveUpdatedBaseline(sameCallsShrunk, noCallBaseline, compareToBaseline(sameCallsShrunk, noCallBaseline)),
    /refusing to widen the baseline/,
    "without reviewed deletions a source shrink is never rederived",
  );
  const debtShrunk = structuredClone(sameCallsShrunk);
  debtShrunk.surfaces.portal.unchecked = [unchecked];
  assert.throws(
    () => deriveReviewed(debtShrunk, oneDeletion, noCallBaseline),
    /reviewed deletions:[\s\S]*(unchecked|new unchecked)/,
    "reviewed deletions never contract a floor while debt remains",
  );
  const staleInventory = structuredClone(sameCallsShrunk);
  staleInventory.inventory_sha256 = "0".repeat(64);
  assert.throws(
    () => deriveReviewed(staleInventory, oneDeletion, noCallBaseline),
    /inventory does not match/,
    "reviewed deletions require the exact method inventory",
  );

  const addedUnchecked = structuredClone(cleanContractionReport);
  addedUnchecked.surfaces.portal.observed = [];
  addedUnchecked.surfaces.portal.unchecked = [unchecked];
  assert.throws(
    () => derive(addedUnchecked),
    /new unchecked additions/,
    "a newly unchecked site must never rederive the call floor",
  );

  const baselineUnchecked = structuredClone(contractionBaseline);
  baselineUnchecked.surfaces.portal.unchecked_sites = [baselineSite(unchecked)];
  const remainingUnchecked = structuredClone(cleanContractionReport);
  remainingUnchecked.surfaces.portal.observed = [];
  remainingUnchecked.surfaces.portal.unchecked = [unchecked];
  assert.throws(
    () => derive(remainingUnchecked, baselineUnchecked),
    /unchecked call sites remain/,
    "pre-existing unchecked debt must be zero before a call-floor contraction",
  );

  const unknownSpelling = structuredClone(cleanContractionReport);
  unknownSpelling.surfaces.portal.unknown_methods = [
    {
      file: "apps/portal/src/future.ts",
      line: 1,
      column: 1,
      method: "auth.futureResultMethod",
    },
  ];
  assert.throws(
    () => derive(unknownSpelling),
    /unknown SDK method spellings/,
    "an unknown resolved-result spelling must block call-floor contraction",
  );

  const staleInventoryDigest = structuredClone(cleanContractionReport);
  staleInventoryDigest.inventory_sha256 = "0".repeat(64);
  assert.throws(
    () => derive(staleInventoryDigest),
    /recomputed content digest/,
    "a stale method-inventory digest must block call-floor contraction",
  );

  const unaddressedInventory = structuredClone(cleanContractionReport);
  delete unaddressedInventory.inventory;
  assert.throws(
    () => derive(unaddressedInventory),
    /recomputed content digest/,
    "an absent same-run method inventory must block call-floor contraction",
  );
}

export function readBaseline(path = BASELINE_FILE) {
  try {
    return parseBaseline(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`missing or malformed baseline ${path}: ${error.message}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const selftest = args.includes("--selftest");
  const update = args.includes("--update");
  const printBaseline = args.includes("--print-baseline");
  const evidenceAt = args.indexOf("--evidence-json");
  const evidencePath = evidenceAt >= 0 ? args[evidenceAt + 1] : null;
  const reviewedAt = args.indexOf("--reviewed-deletions");
  const reviewedRev = reviewedAt >= 0 ? args[reviewedAt + 1] : null;
  const noteAt = args.indexOf("--note");
  const note = noteAt >= 0 ? args[noteAt + 1] : null;
  const known = new Set([
    "--selftest",
    "--update",
    "--print-baseline",
    "--evidence-json",
    "--reviewed-deletions",
    "--note",
  ]);
  const unknownArgs = args.filter(
    (arg, index) =>
      !known.has(arg) &&
      (evidenceAt < 0 || index !== evidenceAt + 1) &&
      (reviewedAt < 0 || index !== reviewedAt + 1) &&
      (noteAt < 0 || index !== noteAt + 1),
  );
  if (
    unknownArgs.length ||
    (evidenceAt >= 0 && !evidencePath) ||
    (reviewedAt >= 0 && (!reviewedRev || !update)) ||
    (noteAt >= 0 && (!note || !update))
  ) {
    console.error(`unknown or incomplete arguments: ${unknownArgs.join(" ")}`);
    process.exit(2);
  }
  if ([selftest, update, printBaseline].filter(Boolean).length > 1) {
    console.error("--selftest, --update and --print-baseline are mutually exclusive");
    process.exit(2);
  }
  if (selftest) {
    runSelfTests();
    if (evidencePath) {
      try {
        writeEvidence(evidencePath, {
          schema_version: 1,
          clause: CLAUSE,
          status: "PASS",
          suite: "browser-supabase-resolved-errors-selftest",
          inventory_sha256: INVENTORY_SHA256,
          guarantees: [
            "checked destructuring and result.error are observed",
            "complete-result adapters propagate ordinary failures",
            "discarded and data-only results are rejected",
            "rejection-only catch and surrounding try/catch are rejected",
            "method aliases and every inventoried SDK spelling are detected",
            "missing/malformed baselines and per-surface corpus shrinkage fail",
            "source-bound debt identities cannot move between surfaces",
          ],
        });
        console.log(`evidence: ${resolve(evidencePath)}`);
      } catch (error) {
        console.error(`could not write immutable evidence: ${error.message}`);
        process.exit(2);
      }
    }
    console.log(`${CLAUSE} browser resolved-error selftest: PASS`);
    return;
  }

  const report = scanRepository();
  if (printBaseline) {
    console.log(JSON.stringify(proposedBaseline(report), null, 2));
    return;
  }

  let baseline;
  try {
    baseline = readBaseline();
  } catch (error) {
    console.error(error.message);
    process.exit(2);
  }
  const comparison = compareToBaseline(report, baseline);
  if (update) {
    let next;
    try {
      let reviewed = null;
      if (reviewedRev) {
        reviewed = reviewedDeletionsSince(reviewedRev);
        for (const name of SURFACE_NAMES) {
          console.log(
            `${CLAUSE} reviewed deletions ${name} since ${reviewed.rev.slice(0, 12)}: ${reviewed.surfaces[name].length}`,
          );
          for (const path of reviewed.surfaces[name]) console.log(`  - ${path}`);
        }
      }
      next = deriveUpdatedBaseline(report, baseline, comparison, reviewed, note);
    } catch (error) {
      console.error(error.message);
      process.exit(1);
    }
    let transition;
    try {
      transition = updateShrinkOnlyRatchet({
        baselinePath: BASELINE_FILE,
        current: next,
        parseBaseline,
        compare: (candidate, prior) => ({
          regressions: [],
          improvements:
            JSON.stringify(candidate) === JSON.stringify(prior)
              ? []
              : ["derived source-bound debt or corpus floor tightened"],
        }),
        serialize: (candidate) => `${JSON.stringify(candidate, null, 2)}\n`,
        label: `${CLAUSE} browser resolved-error baseline`,
      });
    } catch (error) {
      console.error(error.message);
      process.exit(1);
    }
    console.log(
      `${CLAUSE}: baseline ${
        transition.changed
          ? reviewedRev
            ? "rederived (reviewed deletions may contract a source floor)"
            : "tightened"
          : "unchanged"
      }`,
    );
    return;
  }

  const status = comparison.failures.length ? "FAIL" : "PASS";
  const output = publicReport(report, comparison, status);
  for (const name of SURFACE_NAMES) {
    const surface = output.surfaces[name];
    console.log(
      `${name}: ${surface.source_files} production files, ${surface.call_sites} relevant calls, ` +
        `${surface.observed} observed, ${surface.unchecked.length} baseline debt`,
    );
  }
  if (evidencePath) {
    try {
      writeEvidence(evidencePath, output);
      console.log(`evidence: ${resolve(evidencePath)}`);
    } catch (error) {
      console.error(`could not write immutable evidence: ${error.message}`);
      process.exit(2);
    }
  }
  if (comparison.failures.length) {
    console.error(`${CLAUSE} browser resolved-error scan: FAIL\n${comparison.failures.join("\n")}`);
    process.exit(1);
  }
  console.log(`${CLAUSE} browser resolved-error scan: PASS`);
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? "")).href) main();
