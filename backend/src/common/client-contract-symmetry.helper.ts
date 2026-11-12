/**
 * BPA-SURFACE-CONTRACTS D3 - client contract symmetry (US-35.4).
 *
 * FR-011 the checked-in TypeScript (packages/shared) and Dart
 *        (packages/dart-sdk) projections are reproducible from the pinned
 *        generation of backend/openapi.json; a DTO change without
 *        regeneration fails CI (openapi-freshness).
 * FR-012 after regeneration old and new clients preserve wire semantics for
 *        unchanged operations; generated client code is never hand-edited.
 *
 * Pure: the CI gate exports OpenAPI, runs the pinned generators into a scratch
 * directory and hands the digests and documents to this module. One verdict
 * ties the three facts together (OpenAPI fresh, both projections reproduced
 * by the pinned generator from that exact OpenAPI digest, wire semantics
 * preserved) so no single gate can pass while another projection drifts.
 */
import {
  type SurfaceContractFinding,
  canonicalJsonDigest,
  finding,
  isContentDigest,
} from './graph-surface-contracts-policy-helper';

export type ProjectionLanguage = 'typescript' | 'dart';
export const REQUIRED_PROJECTIONS: readonly ProjectionLanguage[] = [
  'typescript',
  'dart',
];

/** Pinned generator per projection (Edge Cases: openapitools 7.20.0). */
export interface GeneratorPin {
  readonly language: ProjectionLanguage;
  readonly generator: string;
  readonly version: string;
}

export interface ProjectionRecord {
  readonly language: ProjectionLanguage;
  /** OpenAPI digest the checked-in projection declares it was generated from. */
  readonly sourceOpenapiDigest: string;
  readonly generator: string;
  readonly generatorVersion: string;
  /** Digest of the checked-in generated tree. */
  readonly checkedInDigest: string;
  /** Digest of the tree the pinned generator reproduces in a clean scratch dir. */
  readonly reproducedDigest: string;
}

export interface FreshnessInput {
  /** Digest of the checked-in backend/openapi.json. */
  readonly checkedInOpenapiDigest: string;
  /** Digest of a fresh `swagger:export` from the current controllers/DTOs. */
  readonly exportedOpenapiDigest: string;
  readonly projections: readonly ProjectionRecord[];
  readonly pins: readonly GeneratorPin[];
}

export function evaluateContractFreshness(input: FreshnessInput): {
  fresh: boolean;
  findings: readonly SurfaceContractFinding[];
} {
  const out: SurfaceContractFinding[] = [];
  if (
    !isContentDigest(input.exportedOpenapiDigest) ||
    input.checkedInOpenapiDigest !== input.exportedOpenapiDigest
  ) {
    out.push(finding('contract_openapi_stale', 'backend/openapi.json'));
  }
  for (const language of REQUIRED_PROJECTIONS) {
    const recs = input.projections.filter((p) => p.language === language);
    if (recs.length !== 1) {
      out.push(finding('contract_projection_missing', language));
      continue;
    }
    const rec = recs[0];
    const pin = input.pins.find((p) => p.language === language);
    if (
      !pin ||
      pin.generator !== rec.generator ||
      pin.version !== rec.generatorVersion
    ) {
      out.push(
        finding(
          'contract_generator_drift',
          `${language}:${rec.generator}@${rec.generatorVersion}`,
        ),
      );
    }
    if (rec.sourceOpenapiDigest !== input.exportedOpenapiDigest) {
      out.push(finding('contract_projection_stale', `${language}:source`));
    }
    if (
      !isContentDigest(rec.checkedInDigest) ||
      rec.checkedInDigest !== rec.reproducedDigest
    ) {
      // Either stale or hand-edited: both fail identically (FR-012).
      out.push(finding('contract_projection_stale', `${language}:tree`));
    }
  }
  return { fresh: out.length === 0, findings: out };
}

// ------------------------------------------------------- wire semantics

export type JsonSchema = {
  $ref?: string;
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
  nullable?: boolean;
  format?: string;
  allOf?: JsonSchema[];
};

export interface OpenApiDocument {
  readonly paths: Record<string, Record<string, OpenApiOperation | unknown>>;
  readonly components?: { schemas?: Record<string, JsonSchema> };
}
export interface OpenApiOperation {
  operationId?: string;
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: JsonSchema }>;
  };
  responses?: Record<
    string,
    { content?: Record<string, { schema?: JsonSchema }> }
  >;
  parameters?: { name: string; in: string; required?: boolean }[];
}

const HTTP_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'patch',
  'head',
  'options',
];
const MAX_DEPTH = 12;

function resolve(
  doc: OpenApiDocument,
  s: JsonSchema | undefined,
  depth = 0,
): JsonSchema | undefined {
  if (!s || depth > MAX_DEPTH) return s;
  if (s.$ref) {
    const name = s.$ref.replace('#/components/schemas/', '');
    return resolve(doc, doc.components?.schemas?.[name], depth + 1);
  }
  if (s.allOf) {
    const merged: JsonSchema = { type: 'object', properties: {}, required: [] };
    for (const part of s.allOf) {
      const r = resolve(doc, part, depth + 1) ?? {};
      Object.assign(merged.properties!, r.properties ?? {});
      merged.required!.push(...(r.required ?? []));
    }
    return merged;
  }
  return s;
}

/** Flattened shape: dotted path -> "type|required|enum" signature. */
function shape(
  doc: OpenApiDocument,
  s: JsonSchema | undefined,
  prefix = '',
  depth = 0,
  out: Record<string, string> = {},
): Record<string, string> {
  const r = resolve(doc, s);
  if (!r || depth > MAX_DEPTH) return out;
  const type = Array.isArray(r.type) ? r.type.join('/') : (r.type ?? 'any');
  out[prefix || '$'] =
    `${type}${r.nullable ? '?' : ''}${r.enum ? `[${r.enum.map(String).sort().join(',')}]` : ''}`;
  for (const [k, v] of Object.entries(r.properties ?? {})) {
    const p = `${prefix}${prefix ? '.' : ''}${k}`;
    shape(doc, v, p, depth + 1, out);
    if ((r.required ?? []).includes(k)) out[`${p}!`] = 'required';
  }
  if (r.items) shape(doc, r.items, `${prefix}[]`, depth + 1, out);
  return out;
}

export interface OperationSemantics {
  readonly method: string;
  readonly path: string;
  readonly request: Readonly<Record<string, string>>;
  readonly responses: Readonly<
    Record<string, Readonly<Record<string, string>>>
  >;
  readonly requiredParams: readonly string[];
}

/** operationId -> wire semantics, independent of generator formatting. */
export function extractOperationSemantics(
  doc: OpenApiDocument,
): Map<string, OperationSemantics> {
  const out = new Map<string, OperationSemantics>();
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const op = item[method] as OpenApiOperation | undefined;
      if (!op?.operationId) continue;
      const body = op.requestBody?.content?.['application/json']?.schema;
      const responses: Record<string, Record<string, string>> = {};
      for (const [status, resp] of Object.entries(op.responses ?? {})) {
        responses[status] = shape(
          doc,
          resp.content?.['application/json']?.schema,
        );
      }
      out.set(op.operationId, {
        method,
        path,
        request: shape(doc, body),
        responses,
        requiredParams: (op.parameters ?? [])
          .filter((p) => p.required)
          .map((p) => `${p.in}:${p.name}`)
          .sort(),
      });
    }
  }
  return out;
}

export interface WireChange {
  readonly operationId: string;
  readonly detail: string;
}

/**
 * FR-012: for every operation present in both documents, an old client must
 * keep working: same method/path, no newly required request field or
 * parameter, no removed or retyped response field, no removed enum value in a
 * response, no removed success status. Additive changes are allowed.
 */
export function compareWireSemantics(
  oldDoc: OpenApiDocument,
  newDoc: OpenApiDocument,
): WireChange[] {
  const before = extractOperationSemantics(oldDoc);
  const after = extractOperationSemantics(newDoc);
  const changes: WireChange[] = [];
  for (const [id, o] of before) {
    const n = after.get(id);
    if (!n) continue; // removal is a breaking-change gate concern, not "unchanged"
    if (o.method !== n.method || o.path !== n.path) {
      changes.push({
        operationId: id,
        detail: `route ${o.method} ${o.path} -> ${n.method} ${n.path}`,
      });
    }
    for (const k of Object.keys(n.request)) {
      if (k.endsWith('!') && !(k in o.request))
        changes.push({
          operationId: id,
          detail: `request newly requires ${k}`,
        });
    }
    for (const p of n.requiredParams) {
      if (!o.requiredParams.includes(p))
        changes.push({
          operationId: id,
          detail: `parameter newly required ${p}`,
        });
    }
    for (const [status, oShape] of Object.entries(o.responses)) {
      const nShape = n.responses[status];
      if (!nShape) {
        if (status.startsWith('2'))
          changes.push({
            operationId: id,
            detail: `response ${status} removed`,
          });
        continue;
      }
      for (const [k, sig] of Object.entries(oShape)) {
        if (!(k in nShape))
          changes.push({
            operationId: id,
            detail: `response ${status} drops ${k}`,
          });
        else if (!sameOrWiderResponse(sig, nShape[k])) {
          changes.push({
            operationId: id,
            detail: `response ${status} ${k}: ${sig} -> ${nShape[k]}`,
          });
        }
      }
    }
  }
  return changes;
}

/** A response enum may shrink; the base type and nullability may not change. */
function sameOrWiderResponse(oldSig: string, newSig: string): boolean {
  if (oldSig === newSig) return true;
  const base = (s: string) => s.replace(/\[.*\]$/, '');
  if (base(oldSig) !== base(newSig)) return false;
  const values = (s: string) =>
    (/\[(.*)\]$/.exec(s)?.[1] ?? '').split(',').filter(Boolean);
  const o = values(oldSig);
  const n = values(newSig);
  return o.length > 0 && n.every((v) => o.includes(v));
}

/**
 * The full US-35.4 verdict: freshness plus semantic preservation, plus a
 * digest of the operation set so the release manifest can bind it.
 */
export function evaluateClientContract(
  freshness: FreshnessInput,
  oldDoc: OpenApiDocument,
  newDoc: OpenApiDocument,
): {
  passes: boolean;
  findings: readonly SurfaceContractFinding[];
  operationSetDigest: string;
} {
  const fresh = evaluateContractFreshness(freshness);
  const wire = compareWireSemantics(oldDoc, newDoc).map((c) =>
    finding('contract_wire_semantics_changed', `${c.operationId}:${c.detail}`),
  );
  const findings = [...fresh.findings, ...wire];
  const ops = [...extractOperationSemantics(newDoc).entries()].sort(
    ([a], [b]) => a.localeCompare(b),
  );
  return {
    passes: findings.length === 0,
    findings,
    operationSetDigest: canonicalJsonDigest(ops),
  };
}

/** Old-client fixture decode: every field the old client requires is present. */
export function fixtureDecodes(
  doc: OpenApiDocument,
  schema: JsonSchema,
  value: unknown,
  depth = 0,
): boolean {
  const s = resolve(doc, schema);
  if (!s || depth > MAX_DEPTH) return true;
  if (value === null) return s.nullable === true;
  const type = Array.isArray(s.type) ? s.type : s.type ? [s.type] : [];
  if (s.enum && !s.enum.includes(value)) return false;
  if (type.includes('array') || s.items) {
    return (
      Array.isArray(value) &&
      value.every((v) => fixtureDecodes(doc, s.items ?? {}, v, depth + 1))
    );
  }
  if (type.includes('object') || s.properties) {
    if (typeof value !== 'object' || Array.isArray(value)) return false;
    const obj = value as Record<string, unknown>;
    if ((s.required ?? []).some((k) => !(k in obj))) return false;
    return Object.entries(s.properties ?? {}).every(
      ([k, v]) => !(k in obj) || fixtureDecodes(doc, v, obj[k], depth + 1),
    );
  }
  if (type.includes('string')) return typeof value === 'string';
  if (type.includes('integer')) return Number.isInteger(value);
  if (type.includes('number')) return typeof value === 'number';
  if (type.includes('boolean')) return typeof value === 'boolean';
  return true;
}
