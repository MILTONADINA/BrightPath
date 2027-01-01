/**
 * Feature 08 FR-010: the platform standing of a profile cell act. A live stored
 * platform-operator grant and, for a write, the platform elevation of the
 * acting session, both read on the transaction the caller names.
 */
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { DutyRuleActor } from '../auth/duty-conflicts/duty-rules.types';
import { loadSessionElevation } from '../auth/mfa-session-proof.helper';
import { holdsLivePlatformOperator } from '../auth/role-grants/role-grant.resolver';
import { PrismaService } from '../prisma/prisma.service';
import type { DutyStepUp } from './cohort-membership-step-up.helper';
import type { ProfileCellOperatorAuthority } from './cohort-profile-lifecycle.port';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import { PROFILE_CELL_DRAFT_DUTY } from './profile-cell-duties';

@Injectable()
export class SessionProfileCellOperatorAuthority implements ProfileCellOperatorAuthority {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_PROFILE_STEP_UP) private readonly stepUp: DutyStepUp,
  ) {}

  isPlatformOperator(
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return holdsLivePlatformOperator(tx ?? this.prisma, personId, new Date());
  }

  /**
   * Both cell duties take the one platform purpose. In the writing
   * transaction the session's second factor is read again as well, so a proof
   * that ran out while the key's lock was held against it refuses.
   */
  async hasFreshStepUp(
    actor: DutyRuleActor,
    request?: Request,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const elevated = await this.stepUp.hasFreshElevation(
      actor.principalId,
      PROFILE_CELL_DRAFT_DUTY,
      request,
      tx,
    );
    if (!elevated || !tx) return elevated;
    return !!(await loadSessionElevation(
      tx,
      actor.principalId,
      actor.sessionId,
    ));
  }
}
