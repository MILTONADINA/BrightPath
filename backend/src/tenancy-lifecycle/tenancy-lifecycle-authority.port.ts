import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { TenancyLifecycleCapability } from '../common/capabilities/tenancy-lifecycle.capabilities';
import { DomainException } from '../common/errors/domain.exception';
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
  ): Promise<boolean>;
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
  ): Promise<boolean>;
}

@Injectable()
export class UnverifiedTenancyLifecycleStepUp implements TenancyLifecycleStepUpPort {
  hasFreshElevation(): Promise<boolean> {
    return Promise.resolve(false);
  }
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
  ): Promise<void> {
    if (!(await this.grants.isGranted(actorUserId, capability))) {
      throw new DomainException(
        ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
        'This lifecycle operation is not granted',
        { capability },
      );
    }
    if (
      !(await this.stepUp.hasFreshElevation(actorUserId, capability, request))
    ) {
      throw new DomainException(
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
  ): Promise<void> {
    if (!(await this.grants.isGranted(actorUserId, capability))) {
      throw new DomainException(
        ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
        'This lifecycle operation is not granted',
        { capability },
      );
    }
  }
}
