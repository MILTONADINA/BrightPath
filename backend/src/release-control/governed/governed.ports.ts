/**
 * Feature 55 GR-02: who may draft and publish a governed record. Each port's
 * default binding refuses everyone; a role name or rank grants nothing. The
 * approver-grant work and the platform operator grant work bind them.
 */
import type { Prisma } from '@prisma/client';

export const PLATFORM_OPERATOR_AUTHORITY = Symbol(
  'PLATFORM_OPERATOR_AUTHORITY',
);
export const SCHOOL_RECORD_AUTHORITY = Symbol('SCHOOL_RECORD_AUTHORITY');

export type GovernedStep = 'draft' | 'publish';

export interface PlatformOperatorAuthority {
  isNamedOperator(
    personId: string,
    family: string,
    step: GovernedStep,
  ): Promise<boolean>;
}

export interface SchoolScope {
  tenantId: string;
  organizationId: string;
}

export interface SchoolRecordAuthority {
  /** The drafter holds the module's own capability for this school. */
  canDraft(
    scope: SchoolScope,
    personId: string,
    family: string,
  ): Promise<boolean>;
  /**
   * The school named this person to approve this family. A caller that writes
   * on the answer passes its own transaction (feature 30 FR-026).
   */
  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

export const REFUSING_PLATFORM_OPERATOR: PlatformOperatorAuthority = {
  isNamedOperator: () => Promise.resolve(false),
};

export const REFUSING_SCHOOL_AUTHORITY: SchoolRecordAuthority = {
  canDraft: () => Promise.resolve(false),
  isNamedApprover: () => Promise.resolve(false),
};
