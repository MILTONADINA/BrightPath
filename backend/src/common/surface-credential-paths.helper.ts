/**
 * BPA-SURFACE-CONTRACTS D3 - surface credential paths (US-35.3).
 *
 * FR-009 portal/PWA requests use the same-origin /api route with the opaque
 *        HttpOnly session cookie; Flutter uses its native Bearer to NestJS
 *        only; no client calls provider database, RPC, Edge Function, Realtime
 *        or general Storage APIs for business data.
 * FR-010 a request carrying both the portal cookie and a Bearer credential, or
 *        a Bearer request to an operation whose catalogue entry names only
 *        BFF_SESSION, is rejected before any business effect (ADR-005 item 6;
 *        ADR-007-A7).
 *
 * The credential channel is DERIVED from what the authentication layer
 * actually verified - never read from a header, query, claim or payload
 * (Data Ownership: Credential channel). The operation catalogue is ADR-007
 * material that does not exist yet: callers pass a test catalogue, and no
 * runtime guard consumes this verdict until ADR-007 is accepted (TRUST-R2).
 */
import {
  type SurfaceContractFinding,
  finding,
} from './graph-surface-contracts-policy-helper';

export type CredentialChannel = 'BFF_SESSION' | 'BEARER';

/** What the authentication layer verified (not what the request claimed). */
export interface VerifiedCredentials {
  readonly sessionCookieVerified: boolean;
  readonly bearerVerified: boolean;
  /** Any credential material present, verified or not (mixing is refused). */
  readonly sessionCookiePresent: boolean;
  readonly bearerPresent: boolean;
}

export type ChannelDerivation =
  | { readonly ok: true; readonly channel: CredentialChannel }
  | { readonly ok: false; readonly finding: SurfaceContractFinding };

export function deriveCredentialChannel(
  creds: VerifiedCredentials,
): ChannelDerivation {
  if (creds.sessionCookiePresent && creds.bearerPresent) {
    return { ok: false, finding: finding('credential_mixed', 'cookie+bearer') };
  }
  if (creds.sessionCookiePresent && creds.sessionCookieVerified) {
    return { ok: true, channel: 'BFF_SESSION' };
  }
  if (creds.bearerPresent && creds.bearerVerified) {
    return { ok: true, channel: 'BEARER' };
  }
  return { ok: false, finding: finding('credential_missing', 'unverified') };
}

/** Operation catalogue projection: operation id -> admitted channels. */
export type OperationChannelCatalogue = ReadonlyMap<
  string,
  readonly CredentialChannel[]
>;

/**
 * FR-010 verdict, evaluated before any business effect. An operation absent
 * from the catalogue is refused (deny by default), never inferred.
 */
export function evaluateOperationChannel(
  operationId: string,
  creds: VerifiedCredentials,
  catalogue: OperationChannelCatalogue,
): {
  admitted: boolean;
  channel?: CredentialChannel;
  findings: SurfaceContractFinding[];
} {
  const derived = deriveCredentialChannel(creds);
  if (!derived.ok) return { admitted: false, findings: [derived.finding] };
  const channels = catalogue.get(operationId);
  if (!channels || channels.length === 0) {
    return {
      admitted: false,
      findings: [finding('operation_not_catalogued', operationId)],
    };
  }
  if (!channels.includes(derived.channel)) {
    return {
      admitted: false,
      findings: [
        finding(
          'credential_channel_not_admitted',
          `${operationId}:${derived.channel}`,
        ),
      ],
    };
  }
  return { admitted: true, channel: derived.channel, findings: [] };
}

// ------------------------------------------------------------------ FR-009

export type ClientSurface = 'portal' | 'pwa' | 'marketing' | 'native';

export interface ClientRequestTarget {
  readonly surface: ClientSurface;
  readonly url: string; // absolute, or same-origin path
  /** Origins the release declares for this surface (preview URLs never count). */
  readonly declaredOrigins: readonly string[];
  /** Provider project hosts (e.g. the Supabase project host). */
  readonly providerHosts: readonly string[];
  /** Declared backend origin for native Bearer traffic. */
  readonly backendOrigin: string;
}

const PROVIDER_BUSINESS_PATHS: readonly { re: RegExp; label: string }[] = [
  { re: /^\/rest\/v1\/rpc\//, label: 'rpc' },
  { re: /^\/rest\/v1\//, label: 'database' },
  { re: /^\/functions\/v1\//, label: 'edge-function' },
  { re: /^\/realtime\/v1\//, label: 'realtime' },
  { re: /^\/storage\/v1\/(?!object\/upload\/sign\/)/, label: 'storage' },
  { re: /^\/graphql\/v1/, label: 'graphql' },
];

/**
 * Classifies one client request. Browser surfaces may only reach a
 * same-origin `/api/` path; native may reach the declared backend origin and,
 * for provider Auth only, the provider `/auth/v1/` path. A backend-issued,
 * one-purpose signed upload capability is byte transfer, not business access.
 */
export function classifyClientRequest(target: ClientRequestTarget): {
  allowed: boolean;
  findings: SurfaceContractFinding[];
} {
  let parsed: URL;
  const base = target.declaredOrigins[0] ?? 'https://invalid.invalid';
  try {
    parsed = new URL(target.url, base);
  } catch {
    return {
      allowed: false,
      findings: [finding('provider_business_call_forbidden', 'unparseable')],
    };
  }
  const origin = parsed.origin;
  const path = parsed.pathname;

  if (target.providerHosts.includes(parsed.host)) {
    const hit = PROVIDER_BUSINESS_PATHS.find((p) => p.re.test(path));
    if (hit) {
      return {
        allowed: false,
        findings: [
          finding(
            'provider_business_call_forbidden',
            `${target.surface}:${hit.label}`,
          ),
        ],
      };
    }
    if (/^\/auth\/v1\//.test(path)) {
      // Browser auth is BFF-mediated (ADR-005); only native may use provider Auth.
      return target.surface === 'native'
        ? { allowed: true, findings: [] }
        : {
            allowed: false,
            findings: [
              finding(
                'provider_business_call_forbidden',
                `${target.surface}:auth`,
              ),
            ],
          };
    }
    if (/^\/storage\/v1\/object\/upload\/sign\//.test(path)) {
      return { allowed: true, findings: [] };
    }
    return {
      allowed: false,
      findings: [
        finding(
          'provider_business_call_forbidden',
          `${target.surface}:provider`,
        ),
      ],
    };
  }

  if (target.surface === 'native') {
    const ok = origin === target.backendOrigin;
    return ok
      ? { allowed: true, findings: [] }
      : {
          allowed: false,
          findings: [
            finding('credential_channel_not_admitted', `native:${origin}`),
          ],
        };
  }
  const sameOrigin = target.declaredOrigins.includes(origin);
  const apiPath = path === '/api' || path.startsWith('/api/');
  if (target.surface === 'marketing' && sameOrigin)
    return { allowed: true, findings: [] };
  return sameOrigin && apiPath
    ? { allowed: true, findings: [] }
    : {
        allowed: false,
        findings: [
          finding(
            'credential_channel_not_admitted',
            `${target.surface}:${origin}${path}`,
          ),
        ],
      };
}

const PROVIDER_CLIENT_PATTERNS: readonly { re: RegExp; label: string }[] = [
  // A value import or re-export (or a dynamic import) can construct a client;
  // a type-only `import type` is erased at compile time and cannot (FR-009).
  {
    re: /^(?!\s*(?:import|export)\s+type\s)\s*(?:import|export)\b[^;]*?from\s+['"]@supabase\/supabase-js['"]|\bimport\s*\(\s*['"]@supabase\/supabase-js['"]\s*\)/m,
    label: 'supabase-js-import',
  },
  { re: /\bcreateClient\s*(?:<[^>]*>)?\s*\(/, label: 'create-client' },
  { re: /\bsupabase\s*\.\s*from\s*\(/, label: 'database' },
  { re: /\bsupabase\s*\.\s*rpc\s*\(/, label: 'rpc' },
  { re: /\.functions\s*\.\s*invoke\s*\(/, label: 'edge-function' },
  { re: /\bsupabase\s*\.\s*channel\s*\(/, label: 'realtime' },
  { re: /\.storage\s*\.\s*from\s*\(/, label: 'storage' },
];

/** Static scan of portal source for direct provider business clients. */
export function scanPortalSourceForProviderClients(
  path: string,
  content: string,
): SurfaceContractFinding[] {
  return PROVIDER_CLIENT_PATTERNS.filter((p) => p.re.test(content)).map((p) =>
    finding('provider_business_call_forbidden', `${path}:${p.label}`),
  );
}
