import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import { DRAFT_FAMILY } from './conduct-assignment-record.helper';
import type { ConductDraftKind } from './conduct-assignment.dto';
import {
  requireLiveConductApprover,
  type ConductActor,
} from './conduct-live-approver.helper';

type Approver = Pick<NamedApproverService, 'decision' | 'requireNamedApprover'>;

export function conflict(code = 'CONDUCT.AUTHORITY.VERSION_CONFLICT'): never {
  throw new ConflictException({ code });
}
export function otherContent(): never {
  return conflict('DUPLICATE_INTENT_DIFFERENT_BODY');
}
export function denied(): never {
  throw new ForbiddenException({ code: 'CONDUCT.AUTHORITY.DENIED' });
}
export function notFound(): never {
  throw new NotFoundException('Not found');
}
export const same = (a: string, b: string) =>
  a.toLowerCase() === b.toLowerCase();

export function named(
  approver: Approver,
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  kind: ConductDraftKind,
) {
  return requireLiveConductApprover(
    approver,
    tx,
    actor,
    school,
    DRAFT_FAMILY[kind],
  );
}

/**
 * The actor is decided for the row's family before they learn anything of it:
 * a person named for neither family reads no row.
 */
export async function decidable(
  approver: Approver,
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  id: string,
) {
  if (actor.impersonated) denied();
  const held: string[] = [];
  for (const family of Object.values(DRAFT_FAMILY))
    if (
      (await approver.decision(school, family, actor.principalId, tx)) ===
      'NAMED_APPROVER'
    )
      held.push(family);
  if (held.length === 0) {
    await named(approver, tx, actor, school, 'PURPOSE');
    denied();
  }
  const row = await tx.conduct_assignment_proposals.findFirst({
    where: { id, tenant_id: actor.tenantId, organization_id: school },
  });
  if (!row) return notFound();
  const kind = row.kind as ConductDraftKind;
  if (!held.includes(DRAFT_FAMILY[kind])) return notFound();
  await named(approver, tx, actor, school, kind);
  return row;
}

/** Compare-and-set on the version read under the lock. */
export async function transition(
  tx: Prisma.TransactionClient,
  actor: ConductActor,
  school: string,
  row: { id: string; version: number },
  state: Prisma.conduct_assignment_proposalsWhereInput,
  data: Prisma.conduct_assignment_proposalsUncheckedUpdateManyInput,
) {
  const changed = await tx.conduct_assignment_proposals.updateMany({
    where: {
      ...state,
      id: row.id,
      tenant_id: actor.tenantId,
      organization_id: school,
      version: row.version,
    },
    data: { ...data, version: { increment: 1 } },
  });
  if (changed.count !== 1) conflict();
}
