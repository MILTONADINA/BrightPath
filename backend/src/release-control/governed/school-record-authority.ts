/** GR-02: the checks every school item service starts with. */
import type { Prisma } from '@prisma/client';
import { refusal } from './governed.errors';
import type { SchoolRecordAuthority, SchoolScope } from './governed.ports';

export async function requireDrafter(
  authority: SchoolRecordAuthority,
  scope: SchoolScope,
  personId: string,
  family: string,
): Promise<void> {
  if (!(await authority.canDraft(scope, personId, family)))
    throw refusal('GOVERNED_DRAFTER_NOT_AUTHORIZED');
}

export async function requireApprover(
  authority: SchoolRecordAuthority,
  scope: SchoolScope,
  personId: string,
  family: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (
    !(await authority.isNamedApprover(
      scope.organizationId,
      family,
      personId,
      tx,
    ))
  )
    throw refusal('GOVERNED_APPROVER_NOT_NAMED');
}

/** Reading the versions needs one of the two authorities. */
export async function requireReader(
  authority: SchoolRecordAuthority,
  scope: SchoolScope,
  personId: string,
  family: string,
): Promise<void> {
  if (
    (await authority.canDraft(scope, personId, family)) ||
    (await authority.isNamedApprover(scope.organizationId, family, personId))
  )
    return;
  throw refusal('GOVERNED_DRAFTER_NOT_AUTHORIZED');
}
