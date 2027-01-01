import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * Who may act on the governed records of this feature (LC-002). Every default
 * refuses: a role name or rank grants nothing, and no grant is inferred.
 */

/** Control-plane families: one platform operator drafts, a different one approves. */
export type ControlPlaneFamily =
  'institution_schema_variants' | 'jurisdiction_profiles';

export const CONTROL_PLANE_AUTHORITY = Symbol(
  'LOCALE_POLICY_CONTROL_PLANE_AUTHORITY',
);

export interface ControlPlaneAuthorityPort {
  /** A caller that writes on the answer passes its own transaction. */
  mayDraft(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
  mayApprove(
    family: ControlPlaneFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

@Injectable()
export class NoControlPlaneAuthority implements ControlPlaneAuthorityPort {
  mayDraft(): Promise<boolean> {
    return Promise.resolve(false);
  }

  mayApprove(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** School-data families published by a person the school named. */
export type SchoolApproverFamily = 'privacy.legal_hold';

export const NAMED_APPROVER = Symbol('LOCALE_POLICY_NAMED_APPROVER');

export interface NamedApproverPort {
  /** A caller that writes on the answer passes its own transaction. */
  isNamedApprover(
    schoolId: string,
    family: SchoolApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}

@Injectable()
export class NoNamedApprover implements NamedApproverPort {
  isNamedApprover(): Promise<boolean> {
    return Promise.resolve(false);
  }
}
