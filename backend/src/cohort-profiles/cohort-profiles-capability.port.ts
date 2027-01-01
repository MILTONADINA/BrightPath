import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';

/**
 * Where feature-08 capability grants come from. OWNER-GRANT-001 is open: no
 * grant routes and no per-feature grant table exist, so the default source
 * grants nothing and every operation refuses before any domain read.
 */
export const COHORT_PROFILE_CAPABILITY_GRANTS = Symbol(
  'COHORT_PROFILE_CAPABILITY_GRANTS',
);

export interface CohortProfilesCapabilityGrantPort {
  /**
   * Control-plane capability held by the platform principal. `drafterId` is who
   * drafted the item an approval takes (feature 30 FR-063).
   */
  platformGranted(
    actorUserId: string,
    capability: CohortProfileCapability,
    drafterId?: string,
    /** The writing transaction, for the read after its lock. */
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /** Tenant-scope capability held by the actor inside the verified tenant. */
  tenantGranted(
    tenantId: string,
    actorUserId: string,
    capability: CohortProfileCapability,
  ): Promise<boolean>;
}

/** Default source: nothing is granted until an owner-approved grant source replaces it. */
@Injectable()
export class DenyAllCohortProfilesCapabilityGrants implements CohortProfilesCapabilityGrantPort {
  platformGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }

  tenantGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/**
 * Feature 30 FR-061: the fresh platform step-up of the ACTING session that an
 * operator write needs on top of its grant.
 */
export const COHORT_PROFILE_STEP_UP = Symbol('COHORT_PROFILE_STEP_UP');

export interface CohortProfilesStepUpPort {
  hasFreshElevation(
    actorUserId: string,
    capability: CohortProfileCapability,
    request?: Request,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

/** Default source: no session is ever found elevated. */
@Injectable()
export class NoCohortProfilesStepUp implements CohortProfilesStepUpPort {
  hasFreshElevation(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
