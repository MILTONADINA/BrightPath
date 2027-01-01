/**
 * Who may draft and publish the feature-08 control-plane records (FR-010,
 * FR-011). No role label or rank answers here: a binding must name the person
 * for the family. The default binding refuses everyone, so nothing can be
 * drafted or published until an owner act replaces it.
 */
import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { DutyRuleAuthority } from '../auth/duty-conflicts/duty-rule-authority.port';

/**
 * Publishing profile cells is also a platform operator's act: a live operator
 * grant for every step and a fresh step-up of the acting session for a write.
 */
export const PROFILE_CELL_OPERATOR_AUTHORITY = Symbol(
  'PROFILE_CELL_OPERATOR_AUTHORITY',
);

export type ProfileCellOperatorAuthority = Pick<
  DutyRuleAuthority,
  'isPlatformOperator' | 'hasFreshStepUp'
>;

export const COHORT_PROFILE_LIFECYCLE_AUTHORITY = Symbol(
  'COHORT_PROFILE_LIFECYCLE_AUTHORITY',
);

export type CohortProfileLifecycleFamily =
  'release.profile_cells' | 'release.cohort_membership';

/** The exact change a receipt must authorize (FR-011). */
export interface CohortMembershipChange {
  draft_id: string;
  tenant_id: string;
  cohort_key: string;
  status: string;
}

export interface CohortProfileLifecycleAuthorityPort {
  isNamedDrafter(
    scope: 'platform',
    family: CohortProfileLifecycleFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  isNamedApprover(
    scope: 'platform',
    family: CohortProfileLifecycleFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /** The release-approver / emergency-disable signature binding point. */
  verifyChangeReceipt(
    change: CohortMembershipChange,
    receiptRef: string,
    /** The publishing transaction, so the receipt is read inside it. */
    db?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

@Injectable()
export class DenyingCohortProfileLifecycleAuthority implements CohortProfileLifecycleAuthorityPort {
  isNamedDrafter(): Promise<boolean> {
    return Promise.resolve(false);
  }

  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }

  verifyChangeReceipt(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
