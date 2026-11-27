#!/usr/bin/env node
/**
 * INV-CONTRACT-032 — the published API must stay backward compatible with the
 * released snapshot, because native apps stay in the field after a release.
 *
 * Compares backend/openapi.json (current) against backend/openapi.released.json
 * (the reference snapshot, refreshed deliberately at release time) and refuses:
 *   removed-path / removed-operation, removed-success-response,
 *   removed-error-response (any documented non-2xx; error schemas are compared too),
 *   added-security / changed-security (scheme or scopes), removed-security,
 *   removed-response-field (2xx schemas), removed-request-field, new-required-request-field,
 *   new-required-parameter, removed-parameter, narrowed-enum, changed-type,
 *   changed-constraint (max/min/length/items/pattern/nullable drift),
 *   response-field-optional, removed-security, changed-operation-id (generated
 *   clients name their methods from it), widened-response-enum (a new value
 *   in a response enum breaks strict clients).
 * Additions are allowed. Intentional breaks are listed in
 * scripts/openapi-breaking-exceptions.json with a reason and a clause id.
 *
 * No dependencies: plain JSON walking, $ref resolved within each document.
 *
 * Usage:
 *   node scripts/check-openapi-breaking.mjs
 *   node scripts/check-openapi-breaking.mjs --selftest
 *   node scripts/check-openapi-breaking.mjs --current <spec> [--released <spec>]
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CURRENT_PATH = "backend/openapi.json";
const RELEASED_PATH = "backend/openapi.released.json";
const SPEC_PATH = "docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md";
const EXCEPTIONS_PATH = "scripts/openapi-breaking-exceptions.json";
const METHODS = ["get", "put", "post", "delete", "options", "head", "patch", "trace"];
// A truncated or empty snapshot would trivially "contain" nothing to break.
const MIN_RELEASED_PATHS = 1_300;
const MIN_RELEASED_OPERATIONS = 1_600;
// The count floors only catch gross truncation. The snapshot itself is pinned by
// content hash, so shrinking it (and openapi.json with it) cannot go unreviewed.
// Refreshing the snapshot at a release means updating this hash in the same,
// reviewed change: `shasum -a 256 backend/openapi.released.json`.
export const RELEASED_SHA256 = "0440db2c534978a607eba9882550c639ea57b5ec6c64d43c3444765cd940dc77";
const CLAUSE_ID = /^INV-[A-Z]+-\d{3}$/;
/** An approver that records the absence of an approval (INV-CONTRACT-032). */
const PLACEHOLDER_APPROVER = /\b(pending|tbd|todo|tba|placeholder|unknown|unassigned|to be (confirmed|decided|determined)|n\/a|none)\b|\?\?/i;

function resolveRef(doc, node) {
  let current = node;
  const seen = new Set();
  while (current && typeof current.$ref === "string") {
    const ref = current.$ref;
    if (!ref.startsWith("#/") || seen.has(ref)) return undefined;
    seen.add(ref);
    current = ref
      .slice(2)
      .split("/")
      .map((t) => t.replaceAll("~1", "/").replaceAll("~0", "~"))
      .reduce((c, t) => (c === undefined || c === null ? undefined : c[t]), doc);
  }
  return current;
}

/** A header or parameter schema, whether declared under `schema` or under `content` (first media type). */
const schemaOf = (holder) => holder?.schema ?? Object.values(holder?.content ?? {})[0]?.schema;

const typeSet = (s) =>
  s.type === undefined ? null : [].concat(s.type).map(String).sort().join("|");

const STRUCTURAL_KEYWORDS = [
  "patternProperties", "propertyNames", "if", "then", "else", "dependentRequired", "dependentSchemas", "dependencies",
  "contains", "unevaluatedProperties", "unevaluatedItems",
];
// Keywords that describe a schema without restricting the values it accepts.
const DESCRIPTIVE_KEYWORDS = new Set([
  "description", "title", "example", "examples", "deprecated", "externalDocs", "xml", "readOnly", "writeOnly", "default", "nullable",
]);
const UPPER_BOUNDS = ["maximum", "maxLength", "maxItems", "maxProperties"];
const LOWER_BOUNDS = ["minimum", "minLength", "minItems", "minProperties"];

/**
 * Constraint drift between two resolved schemas. "tightened" means the new
 * schema accepts/emits a strict subset of values; "loosened" a strict superset;
 * "changed" is a pattern difference that cannot be ordered.
 */
function constraintChanges(o, n) {
  const out = [];
  const has = (v) => v !== undefined && v !== null;
  for (const key of UPPER_BOUNDS) {
    if (has(n[key]) && (!has(o[key]) || n[key] < o[key])) out.push([key, "tightened"]);
    else if (has(o[key]) && (!has(n[key]) || n[key] > o[key])) out.push([key, "loosened"]);
  }
  for (const key of LOWER_BOUNDS) {
    if (has(n[key]) && (!has(o[key]) || n[key] > o[key])) out.push([key, "tightened"]);
    else if (has(o[key]) && (!has(n[key]) || n[key] < o[key])) out.push([key, "loosened"]);
  }
  for (const key of ["exclusiveMaximum", "exclusiveMinimum"]) {
    if (typeof o[key] === "number" || typeof n[key] === "number") {
      const upper = key === "exclusiveMaximum";
      const a = o[key];
      const b = n[key];
      if (has(b) && (!has(a) || (upper ? b < a : b > a))) out.push([key, "tightened"]);
      else if (has(a) && (!has(b) || (upper ? b > a : b < a))) out.push([key, "loosened"]);
    } else if (n[key] === true && o[key] !== true) out.push([key, "tightened"]);
    else if (o[key] === true && n[key] !== true) out.push([key, "loosened"]);
  }
  // additionalProperties:false closes an object; absent/true/schema stay open.
  const closed = (v) => v.additionalProperties === false;
  if (closed(n) && !closed(o)) out.push(["additionalProperties", "tightened"]);
  else if (closed(o) && !closed(n)) out.push(["additionalProperties", "loosened"]);
  if (o.uniqueItems !== true && n.uniqueItems === true) out.push(["uniqueItems", "tightened"]);
  else if (o.uniqueItems === true && n.uniqueItems !== true) out.push(["uniqueItems", "loosened"]);
  for (const key of ["const", "multipleOf"]) {
    const a = o[key];
    const b = n[key];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (!has(a)) out.push([key, "tightened"]);
    else if (!has(b)) out.push([key, "loosened"]);
    else out.push([key, "changed"]);
  }
  if (o.pattern !== n.pattern) {
    if (!has(o.pattern)) out.push(["pattern", "tightened"]);
    else if (!has(n.pattern)) out.push(["pattern", "loosened"]);
    else out.push(["pattern", "changed"]);
  }
  if (JSON.stringify(o.not) !== JSON.stringify(n.not)) {
    // `not` excludes values: adding it tightens, removing it loosens, editing it cannot be ordered.
    if (!has(o.not)) out.push(["not", "tightened"]);
    else if (!has(n.not)) out.push(["not", "loosened"]);
    else out.push(["not", "changed"]);
  }
  // Schema-valued and structural keywords that constrain values: added tightens, removed loosens, edited cannot be ordered.
  for (const key of STRUCTURAL_KEYWORDS) {
    if (JSON.stringify(o[key]) === JSON.stringify(n[key])) continue;
    if (!has(o[key])) out.push([key, "tightened"]);
    else if (!has(n[key])) out.push([key, "loosened"]);
    else out.push([key, "changed"]);
  }
  if (o.nullable === true && n.nullable !== true) out.push(["nullable", "tightened"]);
  else if (n.nullable === true && o.nullable !== true) out.push(["nullable", "loosened"]);
  return out;
}

/**
 * Compare two schemas. `mode` is "request" or "response". Findings are pushed
 * as { kind, where, detail }. `visited` stops $ref cycles on (old,new) pairs.
 */
function compareSchema(ctx, oldRaw, newRaw, mode, where, visited) {
  if (!oldRaw || typeof oldRaw !== "object") return;
  if (!newRaw || typeof newRaw !== "object") {
    ctx.findings.push({ kind: "changed-type", where, detail: "schema removed" });
    return;
  }
  const refPair = `${oldRaw.$ref ?? ""}\u0000${newRaw.$ref ?? ""}`;
  if (oldRaw.$ref || newRaw.$ref) {
    if (visited.has(refPair)) return;
    visited = new Set(visited).add(refPair);
  }
  const o = resolveRef(ctx.old, oldRaw);
  const n = resolveRef(ctx.next, newRaw);
  if (!o || typeof o !== "object") return;
  if (!n || typeof n !== "object") {
    ctx.findings.push({ kind: "changed-type", where, detail: "reference no longer resolves" });
    return;
  }

  const ot = typeSet(o);
  const nt = typeSet(n);
  if (ot !== null && ot !== nt) {
    ctx.findings.push({ kind: "changed-type", where, detail: `${ot} -> ${nt ?? "untyped"}` });
    return;
  }
  if (ot === null && nt !== null && mode === "request") {
    ctx.findings.push({ kind: "changed-type", where, detail: `untyped -> ${nt}` });
    return;
  }
  const restricts = (schema) => Object.keys(schema).some((k) => !DESCRIPTIVE_KEYWORDS.has(k) && !k.startsWith("x-"));
  if (ot === null && mode === "request" && !restricts(o) && restricts(n)) {
    // An unconstrained request schema (`{}`) that now validates (properties, items, composition, ...) rejects values
    // released clients were free to send, even when the new schema declares no top-level `type`.
    ctx.findings.push({ kind: "changed-constraint", where, detail: `schema added to a previously unconstrained request schema (${Object.keys(n).filter((k) => !DESCRIPTIVE_KEYWORDS.has(k)).join(",")})` });
    return;
  }
  for (const [key, direction] of constraintChanges(o, n)) {
    const breaking =
      direction === "changed" || (mode === "request" ? direction === "tightened" : direction === "loosened");
    if (breaking) {
      ctx.findings.push({ kind: "changed-constraint", where, detail: `${key} ${direction} (${JSON.stringify(o[key])} -> ${JSON.stringify(n[key])})`,
      });
    }
  }
  if (o.format !== n.format) {
    // Added: narrows a request, strengthens a response. Dropped: the reverse.
    const added = o.format === undefined;
    const dropped = n.format === undefined;
    const breaking = added ? mode === "request" : dropped ? mode === "response" : true;
    if (breaking) {
      ctx.findings.push({
        kind: "changed-type",
        where,
        detail: `format ${o.format ?? "none"} -> ${n.format ?? "none"}`,
      });
    }
  }
  if (mode === "request" && (o.default !== undefined || n.default !== undefined) && JSON.stringify(o.default) !== JSON.stringify(n.default)) {
    // A released client that omits the field relied on the released default (or, when none was published, on the absence of one).
    ctx.findings.push({
      kind: "changed-default",
      where,
      detail: `default ${JSON.stringify(o.default)} -> ${JSON.stringify(n.default)}`,
    });
  }
  if (o.discriminator !== undefined) {
    const od = o.discriminator ?? {};
    const nd = n.discriminator ?? {};
    const lostMapping = Object.entries(od.mapping ?? {}).filter(([k, v]) => (nd.mapping ?? {})[k] !== v);
    if (od.propertyName !== nd.propertyName || lostMapping.length > 0) {
      ctx.findings.push({
        kind: "changed-discriminator",
        where,
        detail: `discriminator ${od.propertyName ?? "none"} -> ${nd.propertyName ?? "none"}` +
          (lostMapping.length ? ` (mapping ${lostMapping.map(([k]) => k).join(",")} changed or removed)` : ""),
      });
    }
  }
  if (mode === "request" && o.readOnly !== true && n.readOnly === true) {
    ctx.findings.push({ kind: "changed-constraint", where, detail: "readOnly added to a request schema" });
  }
  if (mode === "response" && o.writeOnly !== true && n.writeOnly === true) {
    ctx.findings.push({ kind: "changed-constraint", where, detail: "writeOnly added to a response schema" });
  }
  if (!Array.isArray(o.enum) && Array.isArray(n.enum) && mode === "request") {
    // A new request enum rejects values the released contract accepted.
    ctx.findings.push({ kind: "narrowed-enum", where, detail: "enum added to previously open request schema" });
  }
  if (Array.isArray(o.enum)) {
    if (!Array.isArray(n.enum)) {
      // Dropping the enum widens the accepted/emitted set: allowed.
    } else {
      const kept = new Set(n.enum.map((v) => JSON.stringify(v)));
      const lost = o.enum.filter((v) => !kept.has(JSON.stringify(v)));
      if (mode === "response") {
        const had = new Set(o.enum.map((v) => JSON.stringify(v)));
        const added = n.enum.filter((v) => !had.has(JSON.stringify(v)));
        if (added.length) {
          ctx.findings.push({
            kind: "widened-response-enum",
            where,
            detail: `added ${added.map((v) => JSON.stringify(v)).join(",")}`,
          });
        }
      }
      if (lost.length) {
        ctx.findings.push({
          kind: "narrowed-enum",
          where,
          detail: `removed ${lost.map((v) => JSON.stringify(v)).join(",")}`,
        });
      }
    }
  }

  const oProps = o.properties ?? {};
  const nProps = n.properties ?? {};
  const oReq = new Set(o.required ?? []);
  const nReq = new Set(n.required ?? []);
  for (const name of Object.keys(oProps)) {
    const at = `${where}/properties/${name}`;
    if (!(name in nProps)) {
      ctx.findings.push({
        kind: mode === "response" ? "removed-response-field" : "removed-request-field",
        where: at,
        detail: "field removed",
      });
      continue;
    }
    compareSchema(ctx, oProps[name], nProps[name], mode, at, visited);
  }
  if (mode === "response") {
    for (const name of oReq) {
      if (name in nProps && !nReq.has(name)) {
        ctx.findings.push({
          kind: "response-field-optional",
          where: `${where}/properties/${name}`,
          detail: "guaranteed field became optional",
        });
      }
    }
  }
  if (mode === "request") {
    for (const name of nReq) {
      if (!oReq.has(name)) {
        ctx.findings.push({
          kind: "new-required-request-field",
          where: `${where}/properties/${name}`,
          detail: name in oProps ? "became required" : "new required field",
        });
      }
    }
  }

  const constrains = (s) => s !== null && typeof s === "object" && Object.keys(s).length > 0;
  if (o.items !== undefined) {
    compareSchema(ctx, o.items, n.items, mode, `${where}/items`, visited);
  } else if (mode === "request" && constrains(n.items)) {
    // Elements of a previously untyped request array are now validated: released clients may send others.
    ctx.findings.push({ kind: "changed-constraint", where: `${where}/items`, detail: "items schema added to a previously untyped request array" });
  }
  if (mode === "request" && !constrains(o.additionalProperties) && o.additionalProperties !== false && constrains(n.additionalProperties)) {
    // Open (`true` or absent) extra properties became typed: released clients may send values the new schema rejects.
    ctx.findings.push({ kind: "changed-constraint", where: `${where}/additionalProperties`, detail: "additionalProperties tightened from open to a typed schema" });
  }
  if (o.additionalProperties && typeof o.additionalProperties === "object") {
    compareSchema(
      ctx,
      o.additionalProperties,
      n.additionalProperties && typeof n.additionalProperties === "object"
        ? n.additionalProperties
        : undefined,
      mode,
      `${where}/additionalProperties`,
      visited,
    );
  }
  for (const key of ["allOf", "oneOf", "anyOf"]) {
    const oa = o[key];
    if (!Array.isArray(oa)) {
      if (mode === "request" && Array.isArray(n[key]) && n[key].length > 0) {
        // A composition keyword added to an unconstrained request schema narrows it.
        ctx.findings.push({ kind: "changed-constraint", where, detail: `${key} added` });
      }
      continue;
    }
    const na = n[key];
    if (!Array.isArray(na) || na.length === 0) {
      ctx.findings.push({
        kind: "changed-type",
        where: `${where}/${key}`,
        detail: `${key} branches ${oa.length} -> 0`,
      });
      continue;
    }
    // Cardinality: allOf conjoins (extra branch tightens a request, lost branch
    // loosens a response); oneOf/anyOf alternatives are the reverse.
    const conjunctive = key === "allOf";
    const tightens = conjunctive ? na.length > oa.length : na.length < oa.length;
    const loosens = conjunctive ? na.length < oa.length : na.length > oa.length;
    if (mode === "request" ? tightens : loosens) {
      ctx.findings.push({
        kind: "changed-constraint",
        where: `${where}/${key}`,
        detail: `${key} branches ${oa.length} -> ${na.length}`,
      });
    }
    // Order-insensitive: every released branch needs a compatible new branch.
    oa.forEach((branch, i) => {
      const at = `${where}/${key}/${i}`;
      const probes = na.map((candidate, j) => {
        const sub = { old: ctx.old, next: ctx.next, findings: [] };
        compareSchema(sub, branch, candidate, mode, at, visited);
        return { j, sub };
      });
      if (probes.some((p) => p.sub.findings.length === 0)) return;
      // Report the positional counterpart's findings (or the closest) for diagnosis.
      const best = probes.find((p) => p.j === i) ?? probes[0];
      ctx.findings.push(...best.sub.findings);
    });
  }
}

function jsonContent(doc, holder) {
  const content = resolveRef(doc, holder)?.content;
  if (!content || typeof content !== "object") return {};
  return content;
}

function paramsOf(doc, pathItem, op) {
  const out = new Map();
  for (const list of [pathItem.parameters, op.parameters]) {
    for (const raw of list ?? []) {
      const p = resolveRef(doc, raw);
      if (p && p.name && p.in) out.set(`${p.in}:${p.name}`, p);
    }
  }
  return out;
}

/** Effective serialization of a parameter, with the OpenAPI defaults filled in. */
function paramStyle(p) {
  const style = p.style ?? (p.in === "query" || p.in === "cookie" ? "form" : "simple");
  return { style, explode: p.explode ?? style === "form" };
}

/** Base URLs a released client may use for one operation: operation `servers`, else path-item `servers`, else the document's. */
function operationServers(doc, pathItem, op) {
  const list = [op.servers, pathItem.servers, doc.servers].find((s) => Array.isArray(s) && s.length > 0) ?? [{ url: "/" }];
  return list.map((x) => x?.url);
}

function compareOperation(ctx, id, oldPathItem, newPathItem, oldOp, newOp) {
  if (oldOp.servers !== undefined || oldPathItem.servers !== undefined || newOp.servers !== undefined || newPathItem.servers !== undefined) {
    const kept = new Set(operationServers(ctx.next, newPathItem, newOp));
    for (const url of operationServers(ctx.old, oldPathItem, oldOp)) {
      if (!kept.has(url)) ctx.findings.push({ kind: "changed-servers", where: `${id} servers`, detail: `server ${url} removed` });
    }
  }
  // Generated clients derive method names from operationId.
  if (oldOp.operationId !== undefined && oldOp.operationId !== newOp.operationId) {
    ctx.findings.push({
      kind: "changed-operation-id",
      where: `${id} operationId`,
      detail: `${oldOp.operationId} -> ${newOp.operationId ?? "none"}`,
    });
  }
  // Parameters: a newly required parameter breaks old callers.
  const oldParams = paramsOf(ctx.old, oldPathItem, oldOp);
  const newParams = paramsOf(ctx.next, newPathItem, newOp);
  for (const key of oldParams.keys()) {
    if (!newParams.has(key)) {
      ctx.findings.push({
        kind: "removed-parameter",
        where: `${id} param ${key}`,
        detail: "parameter removed",
      });
    }
  }
  for (const [key, np] of newParams) {
    const op = oldParams.get(key);
    const wasRequired = op ? op.required === true || op.in === "path" : false;
    const isRequired = np.required === true || np.in === "path";
    if (isRequired && !wasRequired) {
      ctx.findings.push({
        kind: "new-required-parameter",
        where: `${id} param ${key}`,
        detail: op ? "became required" : "new required parameter",
      });
    }
    if (op) {
      const [ostyle, nstyle] = [paramStyle(op), paramStyle(np)];
      if (ostyle.style !== nstyle.style || ostyle.explode !== nstyle.explode) {
        ctx.findings.push({
          kind: "changed-parameter-encoding",
          where: `${id} param ${key}`,
          detail: `style/explode ${ostyle.style}/${ostyle.explode} -> ${nstyle.style}/${nstyle.explode}`,
        });
      }
      compareSchema(ctx, schemaOf(op), schemaOf(np), "request", `${id} param ${key}`, new Set());
    }
  }

  // Security: any change to what a released client must present is breaking.
  // Dropping a requirement, adding one where there was none, and swapping the
  // scheme or scopes all change the credentials an installed app sends.
  const oldSec = secKeys(oldOp.security ?? ctx.old.security ?? []);
  const newSec = secKeys(newOp.security ?? ctx.next.security ?? []);
  if (oldSec.length === 0 && newSec.length > 0) {
    ctx.findings.push({ kind: "added-security", where: `${id} security`, detail: "security requirement added" });
  } else if (oldSec.length > 0 && newSec.length === 0) {
    ctx.findings.push({ kind: "removed-security", where: `${id} security`, detail: "security requirement removed" });
  } else if (oldSec.some((k) => !newSec.includes(k))) {
    ctx.findings.push({ kind: "changed-security", where: `${id} security`, detail: "security scheme or scopes changed" });
  }

  // Request body.
  const oldBody = resolveRef(ctx.old, oldOp.requestBody);
  const newBody = resolveRef(ctx.next, newOp.requestBody);
  if (newBody?.required === true && oldBody?.required !== true) {
    ctx.findings.push({
      kind: "new-required-request-field",
      where: `${id} requestBody`,
      detail: oldBody ? "request body became required" : "new required request body",
    });
  }
  if (oldBody) {
    const oc = jsonContent(ctx.old, oldBody);
    const nc = jsonContent(ctx.next, newBody ?? {});
    for (const media of Object.keys(oc)) {
      if (!(media in nc)) {
        ctx.findings.push({
          kind: "changed-type",
          where: `${id} requestBody ${media}`,
          detail: "accepted media type removed",
        });
        continue;
      }
      compareSchema(ctx, oc[media].schema, nc[media].schema, "request", `${id} requestBody ${media}`, new Set());
    }
  }

  // Responses: every released response (2xx and error alike) must survive with
  // a compatible shape; clients branch on 409/422/etc. as much as on 200.
  for (const [status, rawResp] of Object.entries(oldOp.responses ?? {})) {
    const success = /^2\d\d$|^2XX$/i.test(status);
    const newResp = (newOp.responses ?? {})[status];
    if (newResp === undefined) {
      ctx.findings.push({
        kind: success ? "removed-success-response" : "removed-error-response",
        where: `${id} response ${status}`,
        detail: success ? "2xx response removed" : "documented error response removed",
      });
      continue;
    }
    const oldHeaders = resolveRef(ctx.old, rawResp)?.headers ?? {};
    const newHeaders = resolveRef(ctx.next, newResp)?.headers ?? {};
    for (const [name, header] of Object.entries(oldHeaders)) {
      const at = `${id} response ${status} header ${name}`;
      const next = newHeaders[name];
      if (next === undefined) {
        ctx.findings.push({ kind: "removed-response-header", where: at, detail: "response header removed" });
        continue;
      }
      const [oh, nh] = [resolveRef(ctx.old, header), resolveRef(ctx.next, next)];
      if (oh?.required === true && nh?.required !== true) {
        ctx.findings.push({ kind: "response-field-optional", where: at, detail: "guaranteed response header became optional" });
      }
      // A header schema may live under `content` instead of `schema`; moving it must not hide a type change.
      compareSchema(ctx, schemaOf(oh), schemaOf(nh), "response", at, new Set());
    }
    const oc = jsonContent(ctx.old, rawResp);
    const nc = jsonContent(ctx.next, newResp);
    for (const media of Object.keys(oc)) {
      if (!(media in nc)) {
        ctx.findings.push({
          kind: "changed-type",
          where: `${id} response ${status} ${media}`,
          detail: "response media type removed",
        });
        continue;
      }
      compareSchema(ctx, oc[media].schema, nc[media].schema, "response", `${id} response ${status} ${media}`, new Set());
    }
  }
}

/** Canonical, order-insensitive keys for an operation's security alternatives. */
function secKeys(security) {
  return (Array.isArray(security) ? security : []).map((req) =>
    JSON.stringify(Object.keys(req ?? {}).sort().map((name) => [name, [...(req[name] ?? [])].sort()])),
  );
}

/** JSON with object keys sorted, so key order never reads as a change. */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical(value[k])]));
  }
  return value;
}

/** Security schemes a released client authenticates against must keep their shape. */
function compareSecuritySchemes(ctx) {
  const oldSchemes = ctx.old.components?.securitySchemes ?? {};
  const newSchemes = ctx.next.components?.securitySchemes ?? {};
  for (const [name, scheme] of Object.entries(oldSchemes)) {
    const next = newSchemes[name];
    const shape = (v) => JSON.stringify([v?.type, v?.scheme, v?.bearerFormat, v?.in, v?.name, v?.openIdConnectUrl, canonical(v?.flows)]);
    if (next === undefined || shape(next) !== shape(scheme)) {
      ctx.findings.push({ kind: "changed-security", where: `securityScheme ${name}`, detail: "security scheme removed or redefined" });
    }
  }
}

/** A released client's base URL comes from `servers`; dropping one strands it. */
function compareServers(ctx) {
  const urls = (doc) => (Array.isArray(doc.servers) && doc.servers.length > 0 ? doc.servers : [{ url: "/" }]).map((x) => x?.url);
  const kept = new Set(urls(ctx.next));
  for (const url of urls(ctx.old)) {
    if (!kept.has(url)) {
      ctx.findings.push({ kind: "changed-servers", where: "servers", detail: `server ${url} removed` });
    }
  }
}

/**
 * Compare path items (or webhook items) and, recursively, the callbacks of every
 * released operation: a client or receiver implements them just as it does a path.
 */
function compareOperationTrees(ctx, oldItems, newItems, prefix) {
  for (const [name, oldItem] of Object.entries(oldItems)) {
    const newItem = newItems[name];
    const label = `${prefix}${name}`;
    if (!newItem) {
      ctx.findings.push({ kind: "removed-path", where: label, detail: `${prefix ? "webhook" : "path"} removed` });
      continue;
    }
    for (const method of METHODS) {
      if (!oldItem[method]) continue;
      const id = `${method.toUpperCase()} ${label}`;
      if (!newItem[method]) {
        ctx.findings.push({ kind: "removed-operation", where: id, detail: "operation removed" });
        continue;
      }
      compareOperation(ctx, id, oldItem, newItem, oldItem[method], newItem[method]);
      compareCallbacks(ctx, id, oldItem[method], newItem[method]);
    }
  }
}

function compareCallbacks(ctx, id, oldOp, newOp) {
  for (const [cbName, oldCb] of Object.entries(oldOp.callbacks ?? {})) {
    const newCb = newOp.callbacks?.[cbName];
    const where = `${id} callback ${cbName}`;
    if (!newCb || typeof newCb !== "object") {
      ctx.findings.push({ kind: "removed-callback", where, detail: "callback removed" });
      continue;
    }
    compareOperationTrees(ctx, oldCb, newCb, `${where} `);
  }
}

/** Schemas published in components stay compatible even when no path references them. */
function compareComponentSchemas(ctx) {
  const oldSchemas = ctx.old.components?.schemas ?? {};
  const newSchemas = ctx.next.components?.schemas ?? {};
  for (const name of Object.keys(oldSchemas)) {
    const where = `schema ${name}`;
    if (!(name in newSchemas)) {
      ctx.findings.push({ kind: "removed-schema", where, detail: "component schema removed" });
      continue;
    }
    // Direction is unknown without a referencing path, so only direction-free
    // breaks apply: removal and a changed top-level type.
    const [ot, nt] = [typeSet(resolveRef(ctx.old, oldSchemas[name]) ?? {}), typeSet(resolveRef(ctx.next, newSchemas[name]) ?? {})];
    if (ot !== null && ot !== nt) {
      ctx.findings.push({ kind: "changed-type", where, detail: `${ot} -> ${nt ?? "untyped"}` });
    }
  }
}

/** Pure comparison; returns the list of breaking findings (with stable keys). */
export function compareSpecs(released, current) {
  const ctx = { old: released, next: current, findings: [] };
  const oldPaths = released.paths ?? {};
  const newPaths = current.paths ?? {};
  compareOperationTrees(ctx, oldPaths, newPaths, "");
  compareOperationTrees(ctx, released.webhooks ?? {}, current.webhooks ?? {}, "webhook ");
  compareComponentSchemas(ctx);
  compareSecuritySchemes(ctx);
  compareServers(ctx);
  const seenKeys = new Set();
  return ctx.findings
    .map((f) => ({ ...f, key: `${f.kind} ${f.where} :: ${f.detail}` }))
    .filter((f) => !seenKeys.has(f.key) && seenKeys.add(f.key));
}

/** Clause ids defined as `### INV-X-NNN` headings in the invariants spec. */
export function loadClauseIds(file = SPEC_PATH) {
  const text = readFileSync(resolve(ROOT, file), "utf8");
  return new Set([...text.matchAll(/^#{2,4}\s+(INV-[A-Z]+-\d{3})\b/gm)].map((m) => m[1]));
}

const MAX_EXCEPTION_DAYS = 180;

/**
 * Each exception is a reviewed, time-boxed waiver: the clause must exist in the
 * spec, a named approver must own it, and it expires (at most 180 days out).
 */
export function validateExceptions(doc, { clauses = loadClauseIds(), now = new Date() } = {}) {
  const problems = [];
  const list = doc?.exceptions;
  if (!Array.isArray(list)) return ["exceptions file must contain an `exceptions` array"];
  const seen = new Set();
  list.forEach((e, i) => {
    const at = `exceptions[${i}]`;
    if (typeof e?.key !== "string" || !e.key.trim()) problems.push(`${at}: missing key`);
    else if (seen.has(e.key)) problems.push(`${at}: duplicate key ${e.key}`);
    else seen.add(e.key);
    if (typeof e?.reason !== "string" || e.reason.trim().length < 10) {
      problems.push(`${at}: reason must be a descriptive string`);
    }
    if (typeof e?.clause !== "string" || !CLAUSE_ID.test(e.clause)) {
      problems.push(`${at}: clause must be a clause id such as INV-CONTRACT-032`);
    } else if (!clauses.has(e.clause)) {
      problems.push(`${at}: clause ${e.clause} is not defined in ${SPEC_PATH}`);
    }
    if (typeof e?.approver !== "string" || e.approver.trim().length < 3) {
      problems.push(`${at}: approver must name the reviewer who approved the break`);
    } else if (PLACEHOLDER_APPROVER.test(e.approver)) {
      problems.push(`${at}: approver "${e.approver.trim()}" is a placeholder; name the reviewer who approved the break`);
    }
    const expires = typeof e?.expires === "string" && /^\d{4}-\d{2}-\d{2}$/.test(e.expires) ? Date.parse(`${e.expires}T23:59:59Z`) : NaN;
    if (Number.isNaN(expires)) problems.push(`${at}: expires must be a YYYY-MM-DD date`);
    else if (expires < now.getTime()) problems.push(`${at}: exception expired on ${e.expires}`);
    else if (expires > now.getTime() + MAX_EXCEPTION_DAYS * 86_400_000) {
      problems.push(`${at}: expires ${e.expires} is more than ${MAX_EXCEPTION_DAYS} days away`);
    }
  });
  return problems;
}

/** Apply exceptions: returns { blocked, excepted, problems }. */
export function evaluate(released, current, exceptionsDoc, options) {
  const problems = validateExceptions(exceptionsDoc, options);
  const findings = compareSpecs(released, current);
  const allowed = new Set((exceptionsDoc?.exceptions ?? []).map((e) => e.key));
  const blocked = findings.filter((f) => !allowed.has(f.key));
  const excepted = findings.filter((f) => allowed.has(f.key));
  const live = new Set(findings.map((f) => f.key));
  for (const key of allowed) {
    if (!live.has(key)) problems.push(`stale exception (no matching break): ${key}`);
  }
  return { blocked, excepted, problems };
}

function countOperations(doc) {
  let n = 0;
  for (const item of Object.values(doc.paths ?? {})) {
    for (const m of METHODS) if (item[m]) n += 1;
  }
  return n;
}

/** Problems with the released snapshot's bytes against the pinned hash. Pure. */
export function releasedPinProblems(bytes, pin = RELEASED_SHA256) {
  const actual = createHash("sha256").update(bytes).digest("hex");
  return actual === pin
    ? []
    : [
        `released snapshot hash ${actual} does not match the pinned ${pin}; ` +
          `a deliberate release refresh must update RELEASED_SHA256 in the same reviewed change`,
      ];
}

function readJson(rel) {
  const file = resolve(ROOT, rel); // absolute paths (scratch proofs) win
  if (!existsSync(file)) throw new Error(`${rel} is missing`);
  return JSON.parse(readFileSync(file, "utf8"));
}

function argValue(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

/** In CI the gate must read the committed snapshot and the real spec; overrides are for scratch proofs. */
export function overriddenInputs(env, releasedArg, currentArg) {
  if (!env.CI && !env.GITHUB_ACTIONS) return [];
  const out = [];
  if (releasedArg !== RELEASED_PATH) out.push(`--released ${releasedArg} is not allowed in CI; the pinned ${RELEASED_PATH} is always used`);
  if (currentArg !== CURRENT_PATH) out.push(`--current ${currentArg} is not allowed in CI; ${CURRENT_PATH} is always compared`);
  return out;
}

/**
 * The closing FAIL line names the fix that matches the failure: an unreviewed
 * break needs a reviewed entry, while an invalid, stale or expired exceptions
 * file needs the file repaired (adding another entry would not help).
 */
export function failureSummary(blockedCount, problemCount) {
  const parts = [];
  if (blockedCount > 0) {
    parts.push(
      `${blockedCount} breaking API change(s) against ${RELEASED_PATH}; ` +
        `add a reviewed entry to ${EXCEPTIONS_PATH} only for an intentional break.`,
    );
  }
  if (problemCount > 0) {
    parts.push(
      `${problemCount} problem(s) in ${EXCEPTIONS_PATH} (invalid, stale or expired entries); ` +
        `fix or remove those entries, they are not API breaks.`,
    );
  }
  return `FAIL: ${parts.join(" ")}`;
}

function main() {
  const releasedArg = argValue("--released", RELEASED_PATH);
  const overrides = overriddenInputs(process.env, argValue("--released", RELEASED_PATH), argValue("--current", CURRENT_PATH));
  if (overrides.length) {
    for (const p of overrides) console.error(`FAIL: ${p}`);
    return 1;
  }
  const released = readJson(releasedArg);
  // Scratch proofs may pass --released; the committed snapshot is always pinned.
  const pinProblems =
    releasedArg === RELEASED_PATH ? releasedPinProblems(readFileSync(resolve(ROOT, RELEASED_PATH))) : [];
  if (pinProblems.length) {
    for (const p of pinProblems) console.error(`FAIL: ${p}`);
    return 1;
  }
  const current = readJson(argValue("--current", CURRENT_PATH));
  const exceptions = readJson(EXCEPTIONS_PATH);
  const paths = Object.keys(released.paths ?? {}).length;
  const ops = countOperations(released);
  if (paths < MIN_RELEASED_PATHS || ops < MIN_RELEASED_OPERATIONS) {
    console.error(
      `FAIL: released snapshot underscanned (${paths} paths, ${ops} operations; floors ${MIN_RELEASED_PATHS}/${MIN_RELEASED_OPERATIONS}).`,
    );
    return 1;
  }
  const { blocked, excepted, problems } = evaluate(released, current, exceptions);
  for (const p of problems) console.error(`FAIL: ${p}`);
  for (const f of blocked) console.error(`BREAKING: ${f.key} (${f.detail})`);
  if (problems.length || blocked.length) {
    console.error(failureSummary(blocked.length, problems.length));
    return 1;
  }
  console.log(
    `PASS: openapi backward compatible (${paths} released paths, ${ops} operations, ${excepted.length} reviewed exception(s))`,
  );
  return 0;
}

// ---------------------------------------------------------------- selftest

const clone = (v) => JSON.parse(JSON.stringify(v));

function baseSpec() {
  return {
    openapi: "3.0.0",
    servers: [{ url: "https://a.example" }, { url: "https://b.example" }],
    paths: {
      "/items": {
        get: {
          parameters: [
            { name: "limit", in: "query", required: false, schema: { type: "integer" } },
            { name: "kind", in: "query", schema: { type: "string", enum: ["a", "b", "c"] } },
          ],
          responses: {
            200: {
              description: "ok",
              headers: { "X-Total": { schema: { type: "integer" } } },
              content: { "application/json": { schema: { $ref: "#/components/schemas/Page" } } },
            },
            404: { description: "nf" },
          },
        },
        post: {
          requestBody: {
            required: true,
            content: { "application/json": { schema: { $ref: "#/components/schemas/CreateItem" } } },
          },
          responses: {
            201: {
              description: "created",
              content: { "application/json": { schema: { $ref: "#/components/schemas/Item" } } },
            },
          },
        },
      },
      "/items/{id}": {
        delete: {
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: { 204: { description: "gone" } },
        },
      },
    },
    components: {
      schemas: {
        Page: {
          type: "object",
          required: ["data"],
          properties: {
            data: { type: "array", items: { $ref: "#/components/schemas/Item" } },
            total: { type: "integer" },
          },
        },
        Item: {
          type: "object",
          discriminator: { propertyName: "status" },
          properties: {
            id: { type: "string" },
            status: { type: "string", enum: ["open", "closed"] },
            parent: { $ref: "#/components/schemas/Item" },
          },
        },
        CreateItem: {
          type: "object",
          required: ["name"],
          properties: { name: { type: "string" }, note: { type: "string", default: "n" } },
        },
      },
    },
  };
}

export function selftest() {
  const results = [];
  const check = (name, ok) => {
    results.push({ name, ok });
    if (!ok) console.error(`SELFTEST FAIL: ${name}`);
  };
  const kinds = (mutate) => {
    const next = baseSpec();
    mutate(next);
    return compareSpecs(baseSpec(), next).map((f) => f.kind);
  };
  const refused = (name, kind, mutate) => check(`refuses ${name}`, kinds(mutate).includes(kind));
  const allowed = (name, mutate) => check(`allows ${name}`, kinds(mutate).length === 0);
  const S = (n) => n.components.schemas;

  check("identical spec passes", compareSpecs(baseSpec(), baseSpec()).length === 0);
  check("snapshot bytes matching the pin pass", releasedPinProblems("abc", createHash("sha256").update("abc").digest("hex")).length === 0);
  check("snapshot bytes differing from the pin are refused", releasedPinProblems("abd", createHash("sha256").update("abc").digest("hex")).length === 1);

  refused("removed path", "removed-path", (n) => delete n.paths["/items/{id}"]);
  refused("removed operation", "removed-operation", (n) => delete n.paths["/items"].post);
  refused("removed 2xx response", "removed-success-response", (n) => delete n.paths["/items"].get.responses[200]);
  refused("removed 204 response", "removed-success-response", (n) => delete n.paths["/items/{id}"].delete.responses[204]);
  refused("removed response field", "removed-response-field", (n) => delete S(n).Item.properties.status);
  refused("removed nested array-item response field", "removed-response-field", (n) => {
    S(n).Page.properties.data.items = { type: "object", properties: {} };
  });
  refused("newly required request field", "new-required-request-field", (n) => S(n).CreateItem.required.push("note"));
  refused("new required request field", "new-required-request-field", (n) => {
    S(n).CreateItem.properties.extra = { type: "string" };
    S(n).CreateItem.required.push("extra");
  });
  {
    const released = baseSpec();
    delete released.paths["/items"].post.requestBody.required;
    const found = compareSpecs(released, baseSpec()).map((f) => f.kind);
    check("refuses request body made required", found.includes("new-required-request-field"));
  }
  refused("optional param made required", "new-required-parameter", (n) => {
    n.paths["/items"].get.parameters[0].required = true;
  });
  refused("new required param", "new-required-parameter", (n) => {
    n.paths["/items"].get.parameters.push({ name: "tenant", in: "header", required: true, schema: { type: "string" } });
  });
  refused("narrowed request enum (param)", "narrowed-enum", (n) => {
    n.paths["/items"].get.parameters[1].schema.enum = ["a", "b"];
  });
  refused("narrowed response enum", "narrowed-enum", (n) => S(n).Item.properties.status.enum.pop());
  refused("changed response type", "changed-type", (n) => (S(n).Page.properties.total.type = "string"));
  refused("changed request field type", "changed-type", (n) => (S(n).CreateItem.properties.name.type = "integer"));
  refused("changed param type", "changed-type", (n) => (n.paths["/items"].get.parameters[0].schema.type = "string"));
  check("refuses format change", (() => {
    const released = baseSpec();
    released.components.schemas.Page.properties.total.format = "int32";
    const next = baseSpec();
    next.components.schemas.Page.properties.total.format = "int64";
    return compareSpecs(released, next).some((f) => f.kind === "changed-type");
  })());

  // Round-14 review: fields the comparison used to ignore.
  refused("removed server", "changed-servers", (n) => {
    n.servers = [{ url: "https://a.example" }];
  });
  refused("replaced server", "changed-servers", (n) => {
    n.servers = [{ url: "https://c.example" }];
  });
  check("allows an added server", (() => {
    const next = baseSpec();
    next.servers.push({ url: "https://c.example" });
    return compareSpecs(baseSpec(), next).length === 0;
  })());
  refused("parameter style change", "changed-parameter-encoding", (n) => {
    n.paths["/items"].get.parameters[1].style = "pipeDelimited";
  });
  refused("parameter explode change", "changed-parameter-encoding", (n) => {
    n.paths["/items"].get.parameters[1].explode = false;
  });
  refused("request default change", "changed-default", (n) => {
    S(n).CreateItem.properties.note.default = "x";
  });
  refused("request default removal", "changed-default", (n) => {
    delete S(n).CreateItem.properties.note.default;
  });
  refused("added request `not`", "changed-constraint", (n) => {
    S(n).CreateItem.properties.name.not = { enum: ["root"] };
  });
  refused("removed response discriminator", "changed-discriminator", (n) => {
    delete S(n).Item.discriminator;
  });
  refused("readOnly added to a request property", "changed-constraint", (n) => {
    S(n).CreateItem.properties.note.readOnly = true;
  });
  refused("writeOnly added to a response property", "changed-constraint", (n) => {
    S(n).Item.properties.status.writeOnly = true;
  });
  refused("removed response header", "removed-response-header", (n) => {
    delete n.paths["/items"].get.responses[200].headers;
  });
  // Round-1 review: removed parameters, tightened constraints, optionality, security, branch order.
  const withReleased = (name, kind, prep, mutate) => {
    const released = baseSpec();
    prep(released);
    const next = clone(released);
    mutate(next);
    check(name, compareSpecs(released, next).some((f) => f.kind === kind));
  };
  const lim = (n) => n.paths["/items"].get.parameters[0].schema;
  refused("removed query parameter", "removed-parameter", (n) => n.paths["/items"].get.parameters.pop());
  withReleased("refuses lowered maximum", "changed-constraint", (r) => (lim(r).maximum = 100), (n) => (lim(n).maximum = 1));
  withReleased("refuses removed maximum on response", "changed-constraint", (r) => (S(r).Page.properties.total.maximum = 5), (n) => delete S(n).Page.properties.total.maximum);
  refused("added maxLength", "changed-constraint", (n) => (S(n).CreateItem.properties.name.maxLength = 10));
  refused("added minimum", "changed-constraint", (n) => (lim(n).minimum = 1));
  refused("added pattern", "changed-constraint", (n) => (S(n).CreateItem.properties.name.pattern = "^a$"));
  withReleased("refuses changed pattern", "changed-constraint", (r) => (S(r).CreateItem.properties.name.pattern = "^a$"), (n) => (S(n).CreateItem.properties.name.pattern = "^b$"));
  withReleased("refuses nullable removed on request", "changed-constraint", (r) => (S(r).CreateItem.properties.name.nullable = true), (n) => delete S(n).CreateItem.properties.name.nullable);
  refused("response nullable added", "changed-constraint", (n) => (S(n).Item.properties.id.nullable = true));
  withReleased("refuses exclusiveMaximum flag", "changed-constraint", (r) => { lim(r).maximum = 5; }, (n) => { lim(n).maximum = 5; lim(n).exclusiveMaximum = true; });
  refused("response field became optional", "response-field-optional", (n) => (S(n).Page.required = []));
  withReleased("refuses untyped request schema narrowed", "changed-type", (r) => delete lim(r).type, (n) => (lim(n).type = "integer"));
  withReleased("refuses removed security", "removed-security", (r) => (r.paths["/items"].get.security = [{ bearer: [] }]), (n) => (n.paths["/items"].get.security = []));
  withReleased("refuses removed global security", "removed-security", (r) => (r.security = [{ bearer: [] }]), (n) => delete n.security);
  withReleased("refuses added security", "added-security", () => {}, (n) => (n.paths["/items"].get.security = [{ bearer: [] }]));
  withReleased("refuses changed security scheme", "changed-security", (r) => (r.paths["/items"].get.security = [{ bearer: [] }]), (n) => (n.paths["/items"].get.security = [{ apiKey: [] }]));
  withReleased("refuses changed security scopes", "changed-security", (r) => (r.paths["/items"].get.security = [{ oauth: ["read"] }]), (n) => (n.paths["/items"].get.security = [{ oauth: ["write"] }]));
  withReleased("refuses a redefined security scheme", "changed-security", (r) => (r.components.securitySchemes = { bearer: { type: "http", scheme: "bearer" } }), (n) => (n.components.securitySchemes = { bearer: { type: "apiKey", in: "header", name: "x" } }));
  withReleased("refuses a changed error response schema", "removed-response-field", (r) => (r.paths["/items"].get.responses[409] = { description: "c", content: { "application/json": { schema: { type: "object", properties: { code: { type: "string" } } } } } }), (n) => (n.paths["/items"].get.responses[409] = { description: "c", content: { "application/json": { schema: { type: "object", properties: {} } } } }));
  withReleased("refuses oneOf branch change after reorder", "changed-type", (r) => (S(r).Item.oneOf = [{ type: "string" }, { type: "integer" }]), (n) => (S(n).Item.oneOf = [{ type: "integer" }, { type: "boolean" }]));
  check("reordered oneOf yields no findings", (() => {
    const r = baseSpec();
    S(r).Item.oneOf = [{ type: "string" }, { type: "integer" }];
    const n = clone(r);
    S(n).Item.oneOf = [{ type: "integer" }, { type: "string" }];
    return compareSpecs(r, n).length === 0;
  })());
  check("raised request maximum is allowed", (() => {
    const r = baseSpec();
    lim(r).maximum = 10;
    const n = clone(r);
    lim(n).maximum = 100;
    return compareSpecs(r, n).length === 0;
  })());

  allowed("added path", (n) => (n.paths["/new"] = { get: { responses: { 200: { description: "ok" } } } }));
  allowed("added operation", (n) => (n.paths["/items/{id}"].get = { responses: { 200: { description: "ok" } } }));
  allowed("added optional request field", (n) => (S(n).CreateItem.properties.opt = { type: "string" }));
  allowed("added optional param", (n) => {
    n.paths["/items"].get.parameters.push({ name: "q", in: "query", schema: { type: "string" } });
  });
  allowed("added response field", (n) => (S(n).Item.properties.extra = { type: "string" }));
  allowed("added 2xx response code", (n) => (n.paths["/items"].get.responses[206] = { description: "partial" }));
  refused("removed error response", "removed-error-response", (n) => delete n.paths["/items"].get.responses[404]);
  allowed("added error response", (n) => (n.paths["/items"].get.responses[409] = { description: "conflict" }));
  allowed("widened request enum (param)", (n) => n.paths["/items"].get.parameters[1].schema.enum.push("d"));
  refused("widened response enum", "widened-response-enum", (n) => S(n).Item.properties.status.enum.push("archived"));
  check("refuses a renamed operationId", (() => {
    const released = baseSpec();
    released.paths["/items"].get.operationId = "ItemsController_list";
    const next = baseSpec();
    next.paths["/items"].get.operationId = "ItemsController_findAll";
    return compareSpecs(released, next).some((f) => f.kind === "changed-operation-id");
  })());
  check("refuses a removed operationId", (() => {
    const released = baseSpec();
    released.paths["/items"].get.operationId = "ItemsController_list";
    return compareSpecs(released, baseSpec()).some((f) => f.kind === "changed-operation-id");
  })());
  check("allows an unchanged operationId and a newly added one", (() => {
    const released = baseSpec();
    released.paths["/items"].get.operationId = "ItemsController_list";
    const next = baseSpec();
    next.paths["/items"].get.operationId = "ItemsController_list";
    next.paths["/items"].post.operationId = "ItemsController_create";
    return compareSpecs(released, next).length === 0;
  })());
  allowed("required field relaxed", (n) => (S(n).CreateItem.required = []));
  allowed("recursive $ref cycle terminates unchanged", () => {});
  check("recursive $ref change is still found", (() => {
    const next = baseSpec();
    next.components.schemas.Item.properties.parent = { type: "string" };
    return compareSpecs(baseSpec(), next).some((f) => f.kind === "changed-type");
  })());

  // Round-6 review: request-side false negatives and detail-bound exception keys.
  refused("request enum added to an open schema", "narrowed-enum", (n) => (S(n).CreateItem.properties.name.enum = ["x"]));
  refused("request property removed", "removed-request-field", (n) => delete S(n).CreateItem.properties.note);
  refused("additionalProperties:false added", "changed-constraint", (n) => (S(n).CreateItem.additionalProperties = false));
  refused("const added", "changed-constraint", (n) => (S(n).CreateItem.properties.name.const = "x"));
  withReleased("refuses uniqueItems added on request", "changed-constraint", (r) => (S(r).CreateItem.properties.tags = { type: "array", items: { type: "string" } }), (n) => (S(n).CreateItem.properties.tags.uniqueItems = true));
  refused("multipleOf added", "changed-constraint", (n) => (S(n).CreateItem.properties.name.multipleOf = 5));
  refused("oneOf added to an open request schema", "changed-constraint", (n) => (S(n).CreateItem.properties.name.oneOf = [{ type: "string" }]));
  withReleased("refuses format added to a request field", "changed-type", (r) => delete S(r).CreateItem.properties.name.format, (n) => (S(n).CreateItem.properties.name.format = "uuid"));
  withReleased("refuses format dropped from a response field", "changed-type", (r) => (S(r).Item.properties.id.format = "uuid"), (n) => delete S(n).Item.properties.id.format);
  allowed("format added to a response field", (n) => (S(n).Item.properties.id.format = "uuid"));
  check("allows format dropped from a request field", (() => {
    const r = baseSpec();
    S(r).CreateItem.properties.name.format = "uuid";
    const n = clone(r);
    delete S(n).CreateItem.properties.name.format;
    return compareSpecs(r, n).length === 0;
  })());
  withReleased("refuses allOf branch added to a request", "changed-constraint", (r) => (S(r).CreateItem.allOf = [{ type: "object" }]), (n) => (S(n).CreateItem.allOf = [{ type: "object" }, { type: "object", required: ["note"] }]));
  withReleased("refuses allOf branch dropped from a response", "changed-constraint", (r) => (S(r).Item.allOf = [{ type: "object" }, { type: "object" }]), (n) => (S(n).Item.allOf = [{ type: "object" }]));
  withReleased("refuses oneOf branch added to a response", "changed-constraint", (r) => (S(r).Item.oneOf = [{ type: "object" }]), (n) => (S(n).Item.oneOf = [{ type: "object" }, { type: "object" }]));
  withReleased("refuses oneOf branch dropped from a request", "changed-constraint", (r) => (S(r).CreateItem.oneOf = [{ type: "object" }, { type: "object" }]), (n) => (S(n).CreateItem.oneOf = [{ type: "object" }]));
  check("allows oneOf branch added to a request", (() => {
    const r = baseSpec();
    S(r).CreateItem.oneOf = [{ type: "object" }];
    const n = clone(r);
    S(n).CreateItem.oneOf.push({ type: "object" });
    return compareSpecs(r, n).length === 0;
  })());
  allowed("response enum added where none existed", (n) => (S(n).Item.properties.id.enum = ["a"]));
  {
    const r = baseSpec();
    lim(r).maximum = 100;
    const n1 = clone(r);
    lim(n1).maximum = 1;
    const n2 = clone(r);
    lim(n2).maximum = 2;
    const k1 = compareSpecs(r, n1)[0].key;
    const k2 = compareSpecs(r, n2)[0].key;
    check("exception key binds the detail, not just kind+where", k1 !== k2);
  }

  // Exceptions.
  const next = baseSpec();
  delete next.paths["/items/{id}"];
  const key = compareSpecs(baseSpec(), next)[0].key;
  const soon = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const entry = { key, reason: "endpoint replaced by /v2 before any native release", clause: "INV-CONTRACT-032", approver: "api-owner", expires: soon };
  const good = { exceptions: [entry] };
  let r = evaluate(baseSpec(), next, good);
  check("reviewed exception admits the intentional break", r.blocked.length === 0 && r.problems.length === 0 && r.excepted.length === 1);
  r = evaluate(baseSpec(), next, { exceptions: [] });
  check("no exception leaves the break blocked", r.blocked.length === 1);
  r = evaluate(baseSpec(), next, { exceptions: [{ key, reason: "short", clause: "INV-CONTRACT-032" }] });
  check("exception without a real reason is rejected", r.problems.some((p) => p.includes("reason")));
  r = evaluate(baseSpec(), next, { exceptions: [{ key, reason: "a long enough reason here", clause: "nope" }] });
  check("exception without a clause id is rejected", r.problems.some((p) => p.includes("clause")));
  r = evaluate(baseSpec(), baseSpec(), good);
  check("stale exception is rejected", r.problems.some((p) => p.includes("stale")));
  r = evaluate(baseSpec(), next, { exceptions: [good.exceptions[0], good.exceptions[0]] });
  check("duplicate exception is rejected", r.problems.some((p) => p.includes("duplicate")));
  check("malformed exceptions file is rejected", validateExceptions({}).length === 1);
  const rejects = (patch, word) => validateExceptions({ exceptions: [{ ...entry, ...patch }] }).some((p) => p.includes(word));
  check("exception citing an undefined clause is rejected", rejects({ clause: "INV-CONTRACT-999" }, "not defined"));
  check("exception without an approver is rejected", rejects({ approver: undefined }, "approver"));
  check("exception with a placeholder approver is rejected", rejects({ approver: "api-owner (confirmation pending, see round-48 report)" }, "placeholder"));
  check("exception with a TBD approver is rejected", rejects({ approver: "TBD" }, "placeholder"));
  check("exception with a named approver is accepted", validateExceptions({ exceptions: [{ ...entry, approver: "A. Reviewer" }] }, { clauses: new Set(["INV-CONTRACT-032"]) }).length === 0);
  check("exception without an expiry is rejected", rejects({ expires: undefined }, "expires"));
  check("expired exception is rejected", rejects({ expires: "2020-01-01" }, "expired"));
  check("exception expiring beyond the cap is rejected", rejects({ expires: "2999-01-01" }, "days away"));
  check("CI refuses an overridden --released", overriddenInputs({ CI: "true" }, "/tmp/x.json", CURRENT_PATH).length === 1);
  check("CI refuses an overridden --current", overriddenInputs({ GITHUB_ACTIONS: "true" }, RELEASED_PATH, "/tmp/y.json").length === 1);
  check("local runs may override for scratch proofs", overriddenInputs({}, "/tmp/x.json", "/tmp/y.json").length === 0);
  const withWebhook = (doc, op) => ({ ...doc, webhooks: { hook: { post: op } } });
  const hookOp = { operationId: "hook", responses: { 200: { description: "ok" } } };
  check("removed webhook is breaking", compareSpecs(withWebhook(baseSpec(), hookOp), baseSpec()).some((f) => f.kind === "removed-path"));
  const cbSpec = (cb) => {
    const d = baseSpec();
    d.paths["/items"].get.callbacks = cb;
    return d;
  };
  const cbOp = { post: { responses: { 200: { description: "ok" } } } };
  check("removed callback is breaking", compareSpecs(cbSpec({ done: { "{$request.body#/url}": cbOp } }), cbSpec({})).some((f) => f.kind === "removed-callback"));
  const schemaSpec = (schemas) => ({ ...baseSpec(), components: { ...baseSpec().components, schemas } });
  check("removed unreferenced component schema is breaking", compareSpecs(schemaSpec({ Orphan: { type: "object" } }), schemaSpec({})).some((f) => f.kind === "removed-schema"));
  check("retyped unreferenced component schema is breaking", compareSpecs(schemaSpec({ Orphan: { type: "object" } }), schemaSpec({ Orphan: { type: "string" } })).some((f) => f.kind === "changed-type"));

  const failed = results.filter((x) => !x.ok);
  if (failed.length) {
    console.error(`FAIL: openapi-breaking selftest (${failed.length}/${results.length} failed)`);
    return 1;
  }
  console.log(`PASS: openapi-breaking selftest (${results.length} cases)`);
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = process.argv.includes("--selftest") ? selftest() : main();
}
