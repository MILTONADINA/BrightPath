/**
 * Feature 26 FR-010 (BP-FILE-REVOCATION-BOUNDARY-001).
 *
 * Two byte routes exist and they make DIFFERENT promises:
 *
 * - A direct bearer capability (a provider-signed URL) is bounded only by its
 *   expiry and any supported provider-side invalidation. After issuance it
 *   cannot recheck BrightPath authority; revocation denies renewal and new
 *   work, nothing more. This module never models it as continuously checked.
 *
 * - A NestJS-controlled proxy revalidates principal, relationship, scope,
 *   purpose, object and profile generation before the first byte and at
 *   every profile-bounded request, range or chunk boundary, and stops BEFORE
 *   the next boundary on any mismatch, revocation or unavailable authority.
 *   Bytes already delivered, buffered or in flight are never claimed recalled
 *   (FR-011, file-exposure-boundary.policy.ts).
 */
import {
  FileExposureBoundaryDeclaration,
  REVOCATION_BOUNDARY_STATEMENT,
  validateBoundaryDeclaration,
} from './file-exposure-boundary.policy';

/** The authority a proxy stream (or a capability) was bound to at decision time. */
export interface FileAuthorityBinding {
  principalId: string;
  /** Relationship that grants access (guardian link, class assignment, ...). */
  relationshipId: string;
  tenantId: string;
  schoolId: string;
  purpose: string;
  objectKey: string;
  objectVersion: string;
  /** Release-profile generation in force when the decision was made. */
  profileGeneration: number;
}

/**
 * Resolves the CURRENT authority for the bound principal and object from the
 * authoritative store. Returns null when the relationship no longer exists or
 * authority is revoked. Throwing is treated as unavailable authority (closed).
 */
export type CurrentFileAuthorityResolver = (
  binding: FileAuthorityBinding,
) => Promise<FileAuthorityBinding | null>;

export type RevalidationDimension =
  | 'PRINCIPAL'
  | 'RELATIONSHIP'
  | 'SCOPE'
  | 'PURPOSE'
  | 'OBJECT'
  | 'PROFILE_GENERATION';

export type AuthorityComparison =
  | { ok: true }
  | { ok: false; reason: 'REVOKED' }
  | { ok: false; reason: 'MISMATCH'; dimensions: RevalidationDimension[] };

/** Compare bound authority with current authority on every FR-010 dimension. */
export function compareFileAuthority(
  bound: FileAuthorityBinding,
  current: FileAuthorityBinding | null,
): AuthorityComparison {
  if (!current) return { ok: false, reason: 'REVOKED' };
  const dimensions: RevalidationDimension[] = [];
  if (current.principalId !== bound.principalId) dimensions.push('PRINCIPAL');
  if (current.relationshipId !== bound.relationshipId)
    dimensions.push('RELATIONSHIP');
  if (
    current.tenantId !== bound.tenantId ||
    current.schoolId !== bound.schoolId
  ) {
    dimensions.push('SCOPE');
  }
  if (current.purpose !== bound.purpose) dimensions.push('PURPOSE');
  if (
    current.objectKey !== bound.objectKey ||
    current.objectVersion !== bound.objectVersion
  ) {
    dimensions.push('OBJECT');
  }
  if (current.profileGeneration !== bound.profileGeneration) {
    dimensions.push('PROFILE_GENERATION');
  }
  return dimensions.length === 0
    ? { ok: true }
    : { ok: false, reason: 'MISMATCH', dimensions };
}

export type ProxyBoundaryKind = 'FIRST_BYTE' | 'REQUEST' | 'RANGE' | 'CHUNK';

export type ProxyStopReason =
  | 'REVOKED'
  | 'MISMATCH'
  | 'AUTHORITY_UNAVAILABLE'
  | 'NO_BOUNDARY_DECLARATION'
  | 'CHUNK_EXCEEDS_BOUNDARY'
  | 'FIRST_BYTE_NOT_REVALIDATED'
  | 'ALREADY_STOPPED';

export type ProxyGateDecision =
  | { proceed: true; revalidated: boolean }
  | {
      proceed: false;
      boundary: ProxyBoundaryKind;
      reason: ProxyStopReason;
      dimensions: RevalidationDimension[];
      /** Bytes sent before the stop; these are NOT recalled. */
      deliveredBytes: number;
      recallable: false;
      auditStatement: string;
    };

/**
 * One proxy stream's revalidation gate. The caller asks the gate before the
 * first byte, before every new request or range, and before every chunk; the
 * gate revalidates whenever a boundary is due and refuses to send the next
 * chunk on any failure. A stop is sticky: nothing resumes on this gate, a
 * fresh read decision is required.
 */
export class FileProxyRevalidationGate {
  private stopped: Extract<ProxyGateDecision, { proceed: false }> | null = null;
  private firstByteRevalidated = false;
  private deliveredBytes = 0;
  private bytesSinceRevalidation = 0;
  private lastRevalidationAt = 0;

  constructor(
    private readonly bound: FileAuthorityBinding,
    private readonly declaration:
      FileExposureBoundaryDeclaration | null | undefined,
    private readonly resolveCurrent: CurrentFileAuthorityResolver,
    private readonly now: () => number = Date.now,
  ) {}

  get isStopped(): boolean {
    return this.stopped !== null;
  }

  get totalDeliveredBytes(): number {
    return this.deliveredBytes;
  }

  /** Mandatory before the first byte of the stream. */
  beforeFirstByte(): Promise<ProxyGateDecision> {
    return this.revalidate('FIRST_BYTE').then((d) => {
      if (d.proceed) this.firstByteRevalidated = true;
      return d;
    });
  }

  /** Every new HTTP request or range on the stream is its own boundary. */
  beforeRequest(
    kind: 'REQUEST' | 'RANGE' = 'REQUEST',
  ): Promise<ProxyGateDecision> {
    if (!this.firstByteRevalidated)
      return Promise.resolve(this.stop(kind, 'FIRST_BYTE_NOT_REVALIDATED'));
    return this.revalidate(kind);
  }

  /**
   * Ask before sending `chunkBytes`. Revalidates when sending would cross the
   * declared byte budget or the time budget has elapsed, so at most one
   * declared boundary of bytes leaves between two successful revalidations.
   */
  async beforeChunk(chunkBytes: number): Promise<ProxyGateDecision> {
    if (this.stopped) return this.sticky();
    if (!this.firstByteRevalidated)
      return this.stop('CHUNK', 'FIRST_BYTE_NOT_REVALIDATED');
    const verdict = validateBoundaryDeclaration(this.declaration);
    if (!verdict.ok) return this.stop('CHUNK', 'NO_BOUNDARY_DECLARATION');
    const { maxBytes, maxMillis } = verdict.declaration;
    if (
      !Number.isInteger(chunkBytes) ||
      chunkBytes <= 0 ||
      chunkBytes > maxBytes
    ) {
      return this.stop('CHUNK', 'CHUNK_EXCEEDS_BOUNDARY');
    }
    const due =
      this.bytesSinceRevalidation + chunkBytes > maxBytes ||
      this.now() - this.lastRevalidationAt >= maxMillis;
    if (!due) return { proceed: true, revalidated: false };
    return this.revalidate('CHUNK');
  }

  /** Record bytes actually handed to the transport after a proceed decision. */
  recordDelivered(bytes: number): void {
    if (bytes <= 0) return;
    this.deliveredBytes += bytes;
    this.bytesSinceRevalidation += bytes;
  }

  private async revalidate(
    boundary: ProxyBoundaryKind,
  ): Promise<ProxyGateDecision> {
    if (this.stopped) return this.sticky();
    if (!validateBoundaryDeclaration(this.declaration).ok) {
      return this.stop(boundary, 'NO_BOUNDARY_DECLARATION');
    }
    let current: FileAuthorityBinding | null;
    try {
      current = await this.resolveCurrent(this.bound);
    } catch {
      return this.stop(boundary, 'AUTHORITY_UNAVAILABLE');
    }
    const cmp = compareFileAuthority(this.bound, current);
    if (!cmp.ok) {
      return this.stop(
        boundary,
        cmp.reason,
        cmp.reason === 'MISMATCH' ? cmp.dimensions : [],
      );
    }
    this.bytesSinceRevalidation = 0;
    this.lastRevalidationAt = this.now();
    return { proceed: true, revalidated: true };
  }

  private stop(
    boundary: ProxyBoundaryKind,
    reason: ProxyStopReason,
    dimensions: RevalidationDimension[] = [],
  ): ProxyGateDecision {
    if (this.stopped) return this.sticky();
    this.stopped = {
      proceed: false,
      boundary,
      reason,
      dimensions,
      deliveredBytes: this.deliveredBytes,
      recallable: false,
      auditStatement: REVOCATION_BOUNDARY_STATEMENT.audit,
    };
    return this.stopped;
  }

  private sticky(): ProxyGateDecision {
    return {
      ...(this.stopped as Extract<ProxyGateDecision, { proceed: false }>),
      reason: 'ALREADY_STOPPED',
    };
  }
}

// ---------------------------------------------------------------------------
// Direct bearer capability: expiry-bounded only
// ---------------------------------------------------------------------------

export interface DirectBearerCapability {
  kind: 'DIRECT_BEARER';
  binding: FileAuthorityBinding;
  issuedAt: Date;
  expiresAt: Date;
  /** Whether the provider supports invalidating this capability before expiry. */
  providerInvalidation: 'SUPPORTED' | 'UNSUPPORTED';
}

export interface DirectCapabilityRevocationEffect {
  renewal: 'DENIED';
  newWork: 'DENIED';
  /** The capability is never rechecked against BrightPath after issuance. */
  continuousRecheck: false;
  /**
   * Until when the leaked/issued capability may still fetch bytes. With
   * provider invalidation the window ends at confirmed invalidation or expiry,
   * whichever is first; without it, only expiry ends it.
   */
  fetchableUntil: 'EXPIRY' | 'PROVIDER_INVALIDATION_OR_EXPIRY';
  expiresAt: Date;
  requestProviderInvalidation: boolean;
  bytesRecalled: false;
}

/** What a revocation actually does to an already-issued direct capability. */
export function directCapabilityRevocationEffect(
  capability: DirectBearerCapability,
): DirectCapabilityRevocationEffect {
  const supported = capability.providerInvalidation === 'SUPPORTED';
  return {
    renewal: 'DENIED',
    newWork: 'DENIED',
    continuousRecheck: false,
    fetchableUntil: supported ? 'PROVIDER_INVALIDATION_OR_EXPIRY' : 'EXPIRY',
    expiresAt: capability.expiresAt,
    requestProviderInvalidation: supported,
    bytesRecalled: false,
  };
}

/**
 * Whether the provider would still honour the capability at `now`, as
 * declared. This is the provider's behaviour, not a BrightPath authority
 * check: a revoked principal's unexpired capability is still honoured unless
 * the provider confirmed invalidation.
 */
export function directCapabilityHonouredByProvider(
  capability: DirectBearerCapability,
  now: Date,
  providerInvalidationConfirmed: boolean,
): boolean {
  if (now.getTime() >= capability.expiresAt.getTime()) return false;
  if (
    capability.providerInvalidation === 'SUPPORTED' &&
    providerInvalidationConfirmed
  )
    return false;
  return true;
}

/**
 * Renewal (or any new capability for the same object) needs current
 * authority on every dimension. An expired, leaked or replayed capability is
 * never itself evidence of authority.
 */
export async function decideDirectCapabilityRenewal(
  capability: DirectBearerCapability,
  resolveCurrent: CurrentFileAuthorityResolver,
): Promise<
  AuthorityComparison | { ok: false; reason: 'AUTHORITY_UNAVAILABLE' }
> {
  try {
    return compareFileAuthority(
      capability.binding,
      await resolveCurrent(capability.binding),
    );
  } catch {
    return { ok: false, reason: 'AUTHORITY_UNAVAILABLE' };
  }
}

/** Statement used in UI/audit for each route; neither claims recall. */
export const FILE_ROUTE_REVOCATION_CLAIMS = Object.freeze({
  DIRECT_BEARER:
    'Revocation denies renewal and new capabilities. An already-issued link keeps working until it expires or the provider confirms invalidation; it is not rechecked after issue.',
  NESTJS_PROXY:
    'Revocation stops the proxy before its next declared boundary. Bytes already delivered, buffered or in flight are not recalled.',
  claimsContinuousRecheckForDirect: false as const,
  claimsRecall: false as const,
});
