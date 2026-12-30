/**
 * Feature 79 FR-009 / FR-010 / FR-012 / FR-013 - response header-set evaluator.
 *
 * Parses ONE observed response's headers and compares them with the single
 * reviewed policy for its surface and environment. Fail-closed: anything the
 * policy does not positively admit is a violation. Used by the deployed
 * response capture (FR-011), the static config inventory check and the
 * backend error-envelope tests. Pure: no network, no clock.
 *
 * Decisions applied: O-79-1 (HSTS without preload until LB-29), O-79-2 (CSP
 * provider origins derive from the signed profile; release 1 lists none),
 * O-79-7 (no report-uri/report-to in release-1 production).
 */

export type ResponseKind =
  | 'success'
  | 'client_error'
  | 'server_error'
  | 'static_asset'
  | 'service_worker';

export interface HeaderPolicy {
  surface: 'portal' | 'marketing' | 'api';
  environment: string;
  /** First-party origins (the surface's own API). Exact origins only. */
  firstPartyOrigins: readonly string[];
  /** Provider origins the signed profile requires (release 1: none). */
  approvedProviderOrigins: readonly string[];
  /** Whether this surface must carry a CSP (the JSON API does not). */
  requireCsp: boolean;
  /** LB-29 domain lifecycle approved: only then may HSTS carry `preload`. */
  hstsPreloadApproved: boolean;
  /** Decision receipt admitting `style-src 'unsafe-inline'`, if any. */
  styleUnsafeInlineReceipt?: string;
  /** Whether report-uri/report-to are permitted (staging only, O-79-7). */
  allowViolationReporting: boolean;
}

export interface ObservedResponse {
  url: string;
  status: number;
  kind: ResponseKind;
  /** True for authenticated or otherwise sensitive responses. */
  sensitive: boolean;
  headers: Readonly<Record<string, string | readonly string[] | undefined>>;
}

export interface HeaderViolation {
  header: string;
  directive?: string;
  reason: string;
}

export type SecurityHeadersDecision =
  { outcome: 'pass' } | { outcome: 'fail'; violations: HeaderViolation[] };

/** CTO T03: static portal matches the root host; not a JSON API policy. */
export const STATIC_PORTAL_COEP = 'credentialless';

/** Headers whose empty value is always a defect (FR-012). */
const SECURITY_HEADERS = [
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'cache-control',
  'access-control-allow-origin',
  'cross-origin-opener-policy',
  'cross-origin-embedder-policy',
  'cross-origin-resource-policy',
];

const REFERRER_POLICIES = new Set([
  'no-referrer',
  'same-origin',
  'strict-origin',
  'strict-origin-when-cross-origin',
]);

/**
 * CSP directives this evaluator understands. Any other directive name (a typo
 * such as `script-src:`, an injected token, or a directive whose value is not
 * a source list) makes the policy unparsable for release evidence (FR-012).
 */
const KNOWN_CSP_DIRECTIVES = new Set([
  'default-src',
  'script-src',
  'script-src-elem',
  'script-src-attr',
  'style-src',
  'style-src-elem',
  'style-src-attr',
  'img-src',
  'font-src',
  'connect-src',
  'media-src',
  'object-src',
  'frame-src',
  'child-src',
  'worker-src',
  'manifest-src',
  'frame-ancestors',
  'base-uri',
  'form-action',
  'upgrade-insecure-requests',
  'report-uri',
  'report-to',
]);

/** C0 controls (except HTAB) and DEL: never valid in a header value (FR-012). */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/;

const KEYWORDS = new Set([
  "'self'",
  "'none'",
  "'strict-dynamic'",
  "'report-sample'",
]);

function lower(headers: ObservedResponse['headers']): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [k, v] of Object.entries(headers)) {
    if (v === undefined) continue;
    const values = Array.isArray(v)
      ? [...(v as readonly string[])]
      : [v as string];
    out.set(k.toLowerCase(), [...(out.get(k.toLowerCase()) ?? []), ...values]);
  }
  return out;
}

/** Parse one CSP value into directives; duplicates are a malformed policy. */
export function parseCsp(value: string): {
  directives: Map<string, string[]>;
  duplicates: string[];
} {
  const directives = new Map<string, string[]>();
  const duplicates: string[] = [];
  for (const raw of value.split(';')) {
    const [name, ...sources] = raw.trim().split(/\s+/).filter(Boolean);
    if (!name) continue;
    const key = name.toLowerCase();
    if (directives.has(key)) duplicates.push(key);
    else directives.set(key, sources);
  }
  return { directives, duplicates };
}

function isNonceOrHash(source: string): boolean {
  return /^'(nonce-[A-Za-z0-9+/=_-]+|sha(256|384|512)-[A-Za-z0-9+/=]+)'$/.test(
    source,
  );
}

function evaluateCsp(
  values: string[],
  policy: HeaderPolicy,
  v: HeaderViolation[],
): void {
  const h = 'content-security-policy';
  if (values.length === 0) {
    if (policy.requireCsp) v.push({ header: h, reason: 'missing' });
    return;
  }
  // Two headers, or one comma-joined header, are two intersecting policies.
  if (values.length > 1 || values[0].includes(',')) {
    v.push({ header: h, reason: 'multiple_policies' });
  }
  const { directives, duplicates } = parseCsp(values.join(';'));
  for (const d of duplicates) {
    v.push(
      KNOWN_CSP_DIRECTIVES.has(d)
        ? { header: h, directive: d, reason: 'duplicate_directive' }
        : { header: h, reason: 'duplicate_directive' },
    );
  }
  for (const name of directives.keys()) {
    if (!KNOWN_CSP_DIRECTIVES.has(name)) {
      // The unknown name is not echoed: it may be attacker-shaped (AC-007).
      v.push({ header: h, reason: 'unknown_directive' });
    }
  }
  const admitted = new Set([
    ...policy.firstPartyOrigins,
    ...policy.approvedProviderOrigins,
  ]);
  for (const [name, sources] of directives) {
    if (!KNOWN_CSP_DIRECTIVES.has(name)) continue;
    if (
      (name === 'report-uri' || name === 'report-to') &&
      !policy.allowViolationReporting
    ) {
      v.push({ header: h, directive: name, reason: 'reporting_not_permitted' });
      continue;
    }
    for (const s of sources) {
      const reason = sourceViolation(name, s, admitted, policy);
      if (reason) v.push({ header: h, directive: name, reason });
    }
  }
  const scripts = directives.get('script-src') ?? directives.get('default-src');
  if (!scripts)
    v.push({ header: h, directive: 'script-src', reason: 'missing' });
  const ancestors = directives.get('frame-ancestors');
  if (
    !ancestors ||
    !(ancestors.length === 1 && ["'none'", "'self'"].includes(ancestors[0]))
  ) {
    v.push({
      header: h,
      directive: 'frame-ancestors',
      reason: 'not_restricted',
    });
  }
  const object = directives.get('object-src') ?? directives.get('default-src');
  if (!object || object.join(' ') !== "'none'") {
    v.push({ header: h, directive: 'object-src', reason: 'not_none' });
  }
  if (!directives.has('base-uri')) {
    v.push({ header: h, directive: 'base-uri', reason: 'missing' });
  }
}

function sourceViolation(
  directive: string,
  source: string,
  admitted: Set<string>,
  policy: HeaderPolicy,
): string | null {
  if (directive === 'report-uri' || directive === 'report-to') return null;
  if (KEYWORDS.has(source) || isNonceOrHash(source)) return null;
  if (source === "'unsafe-inline'") {
    if (directive === 'style-src' && policy.styleUnsafeInlineReceipt)
      return null;
    return 'unsafe_inline';
  }
  if (source === "'unsafe-eval'" || source === "'wasm-unsafe-eval'")
    return 'unsafe_eval';
  if (source === '*' || source === 'http:' || source === 'https:')
    return 'broad_wildcard';
  if (source.includes('*')) return 'wildcard_source';
  if (source === 'data:' || source === 'blob:') {
    const passive = ['img-src', 'font-src', 'media-src', 'worker-src'];
    return passive.includes(directive) ? null : 'scheme_source_not_allowed';
  }
  let origin: string;
  try {
    origin = new URL(source).origin;
  } catch {
    return 'malformed_source';
  }
  return admitted.has(origin) && origin === source.replace(/\/$/, '')
    ? null
    : 'unapproved_origin';
}

function evaluateHsts(
  values: string[],
  policy: HeaderPolicy,
  v: HeaderViolation[],
): void {
  const h = 'strict-transport-security';
  if (values.length === 0) {
    v.push({ header: h, reason: 'missing' });
    return;
  }
  const value = values.join(',').toLowerCase();
  const maxAge = /max-age=(\d+)/.exec(value);
  if (!maxAge || Number(maxAge[1]) <= 0)
    v.push({ header: h, reason: 'malformed' });
  if (/\bpreload\b/.test(value) && !policy.hstsPreloadApproved) {
    v.push({ header: h, reason: 'preload_before_domain_approval' });
  }
}

function evaluateCache(
  values: string[],
  r: ObservedResponse,
  v: HeaderViolation[],
): void {
  const h = 'cache-control';
  const value = values.join(',').toLowerCase();
  const isError = r.kind === 'client_error' || r.kind === 'server_error';
  if (r.sensitive || isError) {
    if (!/\bno-store\b/.test(value))
      v.push({ header: h, reason: 'missing_no_store' });
  } else if (r.kind === 'service_worker') {
    if (!/\bno-(store|cache)\b/.test(value)) {
      v.push({ header: h, reason: 'service_worker_cacheable' });
    }
  } else if (values.length === 0) {
    v.push({ header: h, reason: 'missing' });
  }
}

/** Evaluate one observed response against its surface policy (fail-closed). */
export function evaluateResponseHeaders(
  response: ObservedResponse,
  policy: HeaderPolicy,
): SecurityHeadersDecision {
  const v: HeaderViolation[] = [];
  const headers = lower(response.headers);
  const get = (name: string) => headers.get(name) ?? [];

  for (const name of SECURITY_HEADERS) {
    for (const value of get(name)) {
      if (value.trim() === '') v.push({ header: name, reason: 'empty_value' });
      else if (CONTROL_CHARS.test(value))
        v.push({ header: name, reason: 'malformed_value' });
    }
  }
  // A value carrying control characters is never evaluated as if it were valid.
  const nonEmpty = (name: string) =>
    get(name).filter((x) => x.trim() !== '' && !CONTROL_CHARS.test(x));

  const acao = nonEmpty('access-control-allow-origin');
  if (acao.includes('*')) {
    v.push({ header: 'access-control-allow-origin', reason: 'broad_wildcard' });
  }
  evaluateCsp(nonEmpty('content-security-policy'), policy, v);
  evaluateHsts(nonEmpty('strict-transport-security'), policy, v);
  if (
    nonEmpty('x-content-type-options').join(',').toLowerCase() !== 'nosniff'
  ) {
    v.push({ header: 'x-content-type-options', reason: 'missing_nosniff' });
  }
  const xfo = nonEmpty('x-frame-options').join(',').toUpperCase();
  const cspFrames = parseCsp(
    nonEmpty('content-security-policy').join(';'),
  ).directives.get('frame-ancestors');
  if (xfo !== '' && !['DENY', 'SAMEORIGIN'].includes(xfo)) {
    // e.g. `ALLOW-FROM x` or a duplicated value: malformed even if CSP covers framing.
    v.push({ header: 'x-frame-options', reason: 'malformed_value' });
  } else if (xfo === '' && !cspFrames) {
    v.push({ header: 'x-frame-options', reason: 'missing_frame_protection' });
  }
  const referrer = nonEmpty('referrer-policy').join(',').toLowerCase();
  if (!REFERRER_POLICIES.has(referrer)) {
    v.push({ header: 'referrer-policy', reason: 'missing_or_permissive' });
  }
  if (policy.surface !== 'api' && nonEmpty('permissions-policy').length === 0) {
    v.push({ header: 'permissions-policy', reason: 'missing' });
  }
  evaluateCache(nonEmpty('cache-control'), response, v);
  if (
    policy.surface === 'portal' &&
    nonEmpty('cross-origin-embedder-policy').join(',') !== STATIC_PORTAL_COEP
  ) {
    v.push({
      header: 'cross-origin-embedder-policy',
      reason: 'portal_policy_mismatch',
    });
  }
  return v.length === 0
    ? { outcome: 'pass' }
    : { outcome: 'fail', violations: v };
}

export const REQUIRED_KINDS: readonly ResponseKind[] = [
  'success',
  'client_error',
  'server_error',
  'static_asset',
  'service_worker',
];

/** The kinds a surface must evidence: the JSON API serves no assets or worker. */
export function requiredKinds(
  surface: HeaderPolicy['surface'],
): readonly ResponseKind[] {
  return surface === 'api'
    ? REQUIRED_KINDS.filter(
        (k) => k !== 'static_asset' && k !== 'service_worker',
      )
    : REQUIRED_KINDS;
}

function statusMatchesKind(kind: ResponseKind, status: number): boolean {
  if (kind === 'client_error') return status >= 400 && status < 500;
  if (kind === 'server_error') return status >= 500;
  return status >= 200 && status < 300;
}

/** The verdict on a captured response: its headers and its expected status. */
export function evaluateCapturedResponse(
  response: ObservedResponse,
  policy: HeaderPolicy,
): SecurityHeadersDecision {
  const decision = evaluateResponseHeaders(response, policy);
  if (statusMatchesKind(response.kind, response.status)) return decision;
  const violations = decision.outcome === 'fail' ? decision.violations : [];
  return {
    outcome: 'fail',
    violations: [
      ...violations,
      { header: ':status', reason: `unexpected_status_${response.status}` },
    ],
  };
}

/** Per-request nonces differ by design; drift compares their presence only. */
function normalizeSource(source: string): string {
  return /^'nonce-/.test(source) ? "'nonce'" : source;
}

function cspDrift(x: string[], y: string[], v: HeaderViolation[]): void {
  const h = 'content-security-policy';
  if (x.length !== y.length) {
    v.push({ header: h, reason: 'environment_drift' });
    return;
  }
  const a = parseCsp(x.join(';')).directives;
  const b = parseCsp(y.join(';')).directives;
  const names = [...new Set([...a.keys(), ...b.keys()])].sort();
  for (const name of names) {
    const sa = (a.get(name) ?? []).map(normalizeSource).sort().join(' ');
    const sb = (b.get(name) ?? []).map(normalizeSource).sort().join(' ');
    if (a.has(name) !== b.has(name) || sa !== sb) {
      const directive = KNOWN_CSP_DIRECTIVES.has(name) ? name : undefined;
      v.push(
        directive
          ? { header: h, directive, reason: 'environment_drift' }
          : { header: h, reason: 'environment_drift' },
      );
    }
  }
}

/**
 * FR-012 cross-environment drift: the same path must carry the same security
 * header set in every environment unless a justification receipt is given.
 * A blank receipt is no receipt (fail-closed). CSP drift names the differing
 * directive; per-request nonce values and source order are not drift.
 */
export function compareEnvironmentHeaderSets(
  a: ObservedResponse,
  b: ObservedResponse,
  justificationReceipt?: string,
): SecurityHeadersDecision {
  if (
    justificationReceipt !== undefined &&
    justificationReceipt.trim() !== ''
  ) {
    return { outcome: 'pass' };
  }
  const la = lower(a.headers);
  const lb = lower(b.headers);
  const v: HeaderViolation[] = [];
  for (const name of SECURITY_HEADERS) {
    if (name === 'strict-transport-security') continue; // host-specific
    if (name === 'content-security-policy') {
      cspDrift(la.get(name) ?? [], lb.get(name) ?? [], v);
      continue;
    }
    const x = (la.get(name) ?? []).join('\n');
    const y = (lb.get(name) ?? []).join('\n');
    if (x !== y) v.push({ header: name, reason: 'environment_drift' });
  }
  return v.length === 0
    ? { outcome: 'pass' }
    : { outcome: 'fail', violations: v };
}
