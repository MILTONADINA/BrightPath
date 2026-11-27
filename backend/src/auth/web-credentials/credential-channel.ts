import { hasValidatedBffPrincipal } from '../bff-request-intake.guard';
import { isReadonlyArray } from '../../common/readonly-array.helper';

/**
 * Feature 42 FR-004 / ADR-007-A7 option (i): credential channel.
 *
 * The channel is derived by the authentication layer AFTER authentication and
 * never from a header, query, claim or payload:
 *   - BFF_SESSION: this exact request was admitted by the BFF cookie intake
 *     (`hasValidatedBffPrincipal`, a WeakMap bound to the request object);
 *   - BEARER: an authenticated principal exists on the request but the BFF
 *     intake did not establish it (the native/Bearer guard path did).
 * An unauthenticated request has no channel.
 */
export const CREDENTIAL_CHANNELS = ['BFF_SESSION', 'BEARER'] as const;
export type CredentialChannel = (typeof CREDENTIAL_CHANNELS)[number];

export function deriveCredentialChannel(request: {
  user?: unknown;
}): CredentialChannel | null {
  if (request.user === undefined || request.user === null) return null;
  return hasValidatedBffPrincipal(request) ? 'BFF_SESSION' : 'BEARER';
}

/**
 * Records the derived channel on the request object. Called ONLY by an
 * authenticator after it has placed the principal on the request (the BFF
 * intake after `validated.set`, SupabaseGuard after passport validation). The
 * value is re-derived from the authentication layer, never copied from a
 * header, query, claim or payload, and the property is non-enumerable and
 * read-only so request serialisation or a handler cannot forge it.
 */
export function stampCredentialChannel(request: {
  user?: unknown;
}): CredentialChannel | null {
  const channel = deriveCredentialChannel(request);
  Object.defineProperty(request, 'credential_channel', {
    value: channel,
    writable: false,
    enumerable: false,
    configurable: true,
  });
  return channel;
}

/**
 * The operation-catalogue id of the matched route
 * (`backend/operation-catalogue.json`, schema brightpath.operation-catalogue.v1:
 * `backend:<METHOD> <full route path>`). Uses the router's matched route
 * template, never the raw URL, so path parameters cannot mint a new id.
 */
export function catalogueOperationIdFor(request: {
  method?: unknown;
  baseUrl?: unknown;
  route?: { path?: unknown };
}): string | null {
  const method = typeof request.method === 'string' ? request.method : null;
  const routePath =
    typeof request.route?.path === 'string' ? request.route.path : null;
  if (!method || !routePath) return null;
  const base = typeof request.baseUrl === 'string' ? request.baseUrl : '';
  return `backend:${method.toUpperCase()} ${base}${routePath}`;
}

/**
 * Per-operation channel manifest. Each ENABLED operation names the channels it
 * serves, keyed by catalogue operation id. FIRST_SCHOOL_PORTAL_V1 is unsigned
 * (ADR-007 Proposed) and no machine-readable enabled list exists:
 * `backend/operation-catalogue.json` carries no activation state, and
 * docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md is a DRAFT that
 * "assigns no catalogue_operation_id" (LB-09 assigns them). The shipped
 * manifest therefore enables nothing: an operation absent from the manifest is
 * not admitted by this stage and remains under ReleaseAdmissionGuard. When the
 * profile is approved, every enabled authenticated user operation is listed
 * here with ['BFF_SESSION'] only (FR-004); public/login ceremonies are not
 * user operations and are never listed.
 */
export type CredentialChannelManifest = Readonly<
  Record<string, readonly CredentialChannel[]>
>;

export const FIRST_SCHOOL_PORTAL_V1_CHANNEL_MANIFEST: CredentialChannelManifest =
  Object.freeze({});

export class CredentialChannelManifestError extends Error {
  constructor(readonly operations: readonly string[]) {
    super(`Credential channel manifest rejected: ${operations.join(', ')}`);
    this.name = 'CredentialChannelManifestError';
  }
}

/**
 * Admission refuses a manifest whose operations do not name channels, name an
 * unknown channel or repeat one (ADR-007-A7: "admission refuses a manifest
 * whose operations do not name channels").
 */
export function assertCredentialChannelManifest(
  manifest: CredentialChannelManifest,
): CredentialChannelManifest {
  const bad = Object.entries(manifest)
    .filter(([operation, channels]) => {
      if (!operation || !isReadonlyArray(channels) || channels.length === 0)
        return true;
      const known = channels.every((c) =>
        (CREDENTIAL_CHANNELS as readonly string[]).includes(c),
      );
      return !known || new Set(channels).size !== channels.length;
    })
    .map(([operation]) => operation);
  if (bad.length > 0) throw new CredentialChannelManifestError(bad);
  return manifest;
}

export type CredentialChannelDecision =
  | { readonly admitted: true; readonly channel: CredentialChannel }
  | {
      readonly admitted: false;
      readonly reason: 'NOT_ENABLED' | 'CHANNEL_NOT_SERVED' | 'UNAUTHENTICATED';
    };

/**
 * Stage-two channel decision for one operation. Fail-closed: an operation not
 * in the manifest is NOT_ENABLED, a missing channel is UNAUTHENTICATED, and a
 * channel the operation does not name is CHANNEL_NOT_SERVED.
 */
export function decideCredentialChannel(
  manifest: CredentialChannelManifest,
  operationId: string,
  channel: CredentialChannel | null,
): CredentialChannelDecision {
  if (!Object.prototype.hasOwnProperty.call(manifest, operationId)) {
    return { admitted: false, reason: 'NOT_ENABLED' };
  }
  if (channel === null) return { admitted: false, reason: 'UNAUTHENTICATED' };
  return manifest[operationId].includes(channel)
    ? { admitted: true, channel }
    : { admitted: false, reason: 'CHANNEL_NOT_SERVED' };
}
