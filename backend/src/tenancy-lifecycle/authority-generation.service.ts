import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertTenantActive } from '../auth/tenant-active.guard';
import {
  bumpPrincipalAuthority,
  bumpTenantAuthority,
  type PrincipalAuthorityChange,
} from './authority-generation-bump.helper';
import {
  AUTHORITY_REVOCATION_REASONS,
  type AuthorityPrincipal,
  type AuthorityRevocationReason,
  type AuthorityScope,
  type AuthoritySnapshot,
  countAuthorityMetric,
  isSnapshotCurrent,
  readGenerationRows,
  snapshotFromRows,
  TENANT_WIDE_REASONS,
} from './authority-generation.helper';

export interface AuthorityBumpInput {
  tenantId: string;
  /** The narrowed principal; null bumps the tenant row (everyone in the tenant). */
  principalId: string | null;
  reason: AuthorityRevocationReason;
  actorUserId: string | null;
}

/**
 * Feature 36 FR-003 (BP-REVOCATION-001). The committed generation is the only
 * authority signal that survives across instances: caches are hints stamped
 * with a snapshot and are validated against it, never trusted on their own.
 */
@Injectable()
export class AuthorityGenerationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Bump inside the caller's revocation transaction. There is deliberately no
   * overload without `tx`: a bump committed apart from the revocation could be
   * lost while the revocation stands (or the reverse).
   */
  async bump(
    tx: Prisma.TransactionClient,
    input: AuthorityBumpInput,
  ): Promise<bigint> {
    if (!AUTHORITY_REVOCATION_REASONS.includes(input.reason)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Unknown revocation reason',
      );
    }
    const tenantWide = TENANT_WIDE_REASONS.has(input.reason);
    if (tenantWide && input.principalId !== null) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'A tenant-wide revocation must bump the tenant generation',
        { reason: input.reason },
      );
    }
    if (input.principalId === null) {
      return bumpTenantAuthority(tx, input);
    }
    return bumpPrincipalAuthority(tx, {
      tenantId: input.tenantId,
      principalId: input.principalId,
      reason: input.reason as PrincipalAuthorityChange['reason'],
      actorUserId: input.actorUserId,
    });
  }

  /** Committed snapshot; a read failure fails closed (503), never "generation 0". */
  async readCommitted(
    tenantId: string,
    principalId: string,
  ): Promise<AuthoritySnapshot> {
    try {
      const rows = await readGenerationRows(this.prisma, tenantId, principalId);
      return snapshotFromRows(tenantId, principalId, rows);
    } catch {
      countAuthorityMetric('revocation_denied_total', 'generation_unavailable');
      throw new DomainException(
        ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE,
        'Authority could not be verified. Please try again.',
      );
    }
  }

  /**
   * Reusable protected-boundary and effect-time check. Re-reads the committed
   * generation; when the caller holds a snapshot from an earlier decision
   * (cache hint, reservation, queued intent) it must still be current.
   * Returns the committed snapshot so the caller can stamp what it decides.
   *
   * Order: tenant ownership of the scope (foreign scope is 404 and reveals
   * nothing), tenant liveness, then generation.
   */
  async assertCurrentAuthority(
    principal: AuthorityPrincipal,
    scope: AuthorityScope,
    observed?: AuthoritySnapshot | null,
  ): Promise<AuthoritySnapshot> {
    const tenantId = principal.tenantId;
    if (!tenantId || !principal.userId) {
      // Tenantless principals (platform operators) have no tenant generation
      // row; they are refused here and use their own catalogued boundary.
      countAuthorityMetric('revocation_denied_total', 'no_tenant');
      throw new DomainException(
        ErrorCode.AUTHORITY_GENERATION_STALE,
        'Authority is not current',
      );
    }
    if (scope.tenantId !== tenantId) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    }
    if (scope.kind === 'leaf')
      await this.assertLeafInTenant(tenantId, scope.organizationId);
    // US-36.1 (BP-BLUEPRINT-0091-R03-AC-001): a restricted or suspended tenant
    // still authenticates so its retained paths stay reachable (FR-023), but
    // the effect-time authority check admits no NEW effect for it.
    const access = await assertTenantActive(this.prisma, tenantId);
    if (access && access.lifecycle !== 'active') {
      countAuthorityMetric('revocation_denied_total', 'tenant_lifecycle');
      throw new DomainException(
        access.lifecycle === 'suspended'
          ? ErrorCode.TENANT_SUSPENDED
          : ErrorCode.TENANT_RESTRICTED,
        'New work is not available while the school is restricted or suspended',
      );
    }
    const committed = await this.readCommitted(tenantId, principal.userId);
    if (observed && !isSnapshotCurrent(observed, committed)) {
      countAuthorityMetric('revocation_denied_total', 'stale_generation');
      throw new DomainException(
        ErrorCode.AUTHORITY_GENERATION_STALE,
        'Authority changed since this action was prepared',
      );
    }
    return committed;
  }

  private async assertLeafInTenant(
    tenantId: string,
    organizationId: string,
  ): Promise<void> {
    if (typeof organizationId !== 'string' || organizationId.length === 0) {
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    }
    const leaf = await this.prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!leaf)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
  }
}
