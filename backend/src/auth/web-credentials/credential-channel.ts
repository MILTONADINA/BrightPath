import { hasValidatedBffPrincipal } from '../bff-request-intake.guard';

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
 * Per-operation channel manifest. Each ENABLED operation names the channels it
 * serves. FIRST_SCHOOL_PORTAL_V1 is unsigned (ADR-007 Proposed), so the
 * shipped manifest enables nothing: an operation absent from the manifest is
 * not admitted by this stage and remains under ReleaseAdmissionGuard.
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
      if (!operation || !Array.isArray(channels) || channels.length === 0)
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
