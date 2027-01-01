/**
 * Feature 08 FR-011 (PROVISIONAL, CTO 2026-12-31): the named drafter and
 * approver of cohort membership are operators the verified roster names for
 * that duty, with a live stored grant. The receipt is a signed cohort change
 * release authority already stored. Profile cells (FR-010) are named the same
 * way, each family by its own two duties.
 */
import type { Prisma } from '@prisma/client';
import { Injectable } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PrismaService } from '../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_BOOT,
  type ReleaseAuthorityBootSource,
} from '../release-authority/release-authority-gate.helper';
import {
  COHORT_MEMBERSHIP_DRAFT_DUTY,
  COHORT_MEMBERSHIP_PUBLISH_DUTY,
} from './cohort-membership-duties';
import {
  PROFILE_CELL_DRAFT_DUTY,
  PROFILE_CELL_PUBLISH_DUTY,
} from './profile-cell-duties';
import {
  installedTarget,
  signedChangeVerifies,
  type InstalledTarget,
  type SignedChangeReader,
} from './cohort-membership-signed-change.helper';
import type {
  CohortMembershipChange,
  CohortProfileLifecycleAuthorityPort,
  CohortProfileLifecycleFamily,
} from './cohort-profile-lifecycle.port';

const DUTIES: Record<
  CohortProfileLifecycleFamily,
  { draft: string; publish: string }
> = {
  'release.profile_cells': {
    draft: PROFILE_CELL_DRAFT_DUTY,
    publish: PROFILE_CELL_PUBLISH_DUTY,
  },
  'release.cohort_membership': {
    draft: COHORT_MEMBERSHIP_DRAFT_DUTY,
    publish: COHORT_MEMBERSHIP_PUBLISH_DUTY,
  },
};

@Injectable()
export class RosterCohortProfileLifecycleAuthority implements CohortProfileLifecycleAuthorityPort {
  constructor(
    private readonly sources: AuthoritySourceResolver,
    private readonly prisma: PrismaService,
    private readonly moduleRef: ModuleRef,
  ) {}

  isNamedDrafter(
    _scope: 'platform',
    family: CohortProfileLifecycleFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.holds(personId, DUTIES[family].draft, tx);
  }

  isNamedApprover(
    _scope: 'platform',
    family: CohortProfileLifecycleFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.holds(personId, DUTIES[family].publish, tx);
  }

  async verifyChangeReceipt(
    change: CohortMembershipChange,
    receiptRef: string,
    db: SignedChangeReader = this.prisma,
  ): Promise<boolean> {
    const target = this.target();
    if (!target) return false;
    return signedChangeVerifies(db, target, change, receiptRef, new Date());
  }

  /** The installed deployment target, or null: nothing verifies without it. */
  target(): InstalledTarget | null {
    try {
      const boot = this.moduleRef.get<ReleaseAuthorityBootSource>(
        RELEASE_AUTHORITY_BOOT,
        { strict: false },
      );
      return installedTarget(boot, new Date());
    } catch {
      return null;
    }
  }

  private holds(
    personId: string,
    duty: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.sources.holdsAsOperator(personId, duty, tx);
  }
}
