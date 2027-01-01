import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { TenancyLifecycleCapability } from '../common/capabilities/tenancy-lifecycle.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Where tenancy-lifecycle capability grants come from. OWNER-GRANT-001 is
 * open: no grant table or grant route exists, so the default source grants
 * nothing and every gated operation stays disabled.
 */
export const TENANCY_LIFECYCLE_GRANTS = Symbol('TENANCY_LIFECYCLE_GRANTS');

export interface TenancyLifecycleGrantPort {
  /** True only when an approved grant source answers for this actor. */
  isGranted(
    actorUserId: string,
    capability: TenancyLifecycleCapability,
    acting?: LifecycleActing,
  ): Promise<boolean>;
}

/**
 * The acting request, and the target tenant where the route has verified that
 * it is the caller's own (feature 30 FR-049, FR-050).
 */
export interface LifecycleActing {
  request?: Request;
  tenantId?: string;
  /** Set by `assert`, the write path (feature 30 FR-056). */
  records?: boolean;
  /** The writing transaction, for the read after its lock (FR-018c AC3). */
  tx?: Prisma.TransactionClient;
}

@Injectable()
export class DenyAllTenancyLifecycleGrants implements TenancyLifecycleGrantPort {
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/**
 * Purpose-bound step-up (current password plus fresh TOTP, valid 15 minutes,
 * one purpose; feature 36 "Step-up for tenant lifecycle", LB-06-F08). The
 * module binds SessionElevationTenancyLifecycleStepUp, which reads the
 * session_elevations grant of the ACTING session resolved from `request`
 * (never from a client-supplied session or purpose). The Unverified default
 * below answers "not elevated" and stays for surfaces without a verifier.
 */
export const TENANCY_LIFECYCLE_STEP_UP = Symbol('TENANCY_LIFECYCLE_STEP_UP');

export interface TenancyLifecycleStepUpPort {
  hasFreshElevation(
    actorUserId: string,
    purpose: TenancyLifecycleCapability,
    request?: Request,
    /** Asked again inside the writing transaction, after its locks. */
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

@Injectable()
export class UnverifiedTenancyLifecycleStepUp implements TenancyLifecycleStepUpPort {
  hasFreshElevation(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/**
 * Feature 30 FR-050: a tenant-owner route names its tenant in the path, so it
 * answers only when that is the caller's verified tenant, before any read.
 */
export function ownPathTenant(
  request: Request,
  pathTenantId: string,
  capability: TenancyLifecycleCapability,
): string {
  const { user } = request as { user?: { tenant_id?: string | null } };
  if (!user?.tenant_id || user.tenant_id !== pathTenantId) {
    throw new DomainException(
      ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
      'This lifecycle operation is not granted',
      { capability },
    );
  }
  return user.tenant_id;
}

/**
 * Single authority check for every effectful lifecycle operation: the grant is
 * read first (a missing grant reveals nothing else), then the purpose-bound
 * elevation. Both are re-read per request; nothing is cached.
 */
@Injectable()
export class TenancyLifecycleAuthority {
  constructor(
    @Inject(TENANCY_LIFECYCLE_GRANTS)
    private readonly grants: TenancyLifecycleGrantPort,
    @Inject(TENANCY_LIFECYCLE_STEP_UP)
    private readonly stepUp: TenancyLifecycleStepUpPort,
  ) {}

  /** `request` is the acting HTTP request; without it no step-up is found. */
  async assert(
    actorUserId: string,
    capability: TenancyLifecycleCapability,
    request?: Request,
    tenantId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    // The first read marked any newer roster; the read after the lock writes nothing.
    const acting = { request, tenantId, records: !tx, tx };
    await this.requireGrant(actorUserId, capability, acting);
    const proof: Parameters<TenancyLifecycleStepUpPort['hasFreshElevation']> = [
      actorUserId,
      capability,
      request,
    ];
    if (tx) proof.push(tx);
    if (!(await this.stepUp.hasFreshElevation(...proof))) {
      throw new StepUpRefusal(
        ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
        'A fresh step-up for this operation is required',
        { capability },
      );
    }
  }

  /** Grant check only, for reads that change nothing. */
  async assertGranted(
    actorUserId: string,
    capability: TenancyLifecycleCapability,
    request?: Request,
    tenantId?: string,
    /** Asked again inside the writing transaction, after its locks. */
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const acting = tx
      ? { request, tenantId, records: false, tx }
      : { request, tenantId };
    await this.requireGrant(actorUserId, capability, acting);
  }

  private async requireGrant(
    actorUserId: string,
    capability: TenancyLifecycleCapability,
    acting: LifecycleActing,
  ): Promise<void> {
    if (!(await this.grants.isGranted(actorUserId, capability, acting))) {
      // Raised before any write; the owner's grant also lapses with the step-up.
      throw new StepUpRefusal(
        ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
        'This lifecycle operation is not granted',
        { capability },
      );
    }
  }
}
