import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { lockSchoolGrants } from '../../auth/role-grants/role-grant-rules.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { unavailable } from '../access-grants/access-governance';
import { contentColumns, storeItems } from './lms-governed-content.helper';
import { headRecord } from './lms-governed-in-force.helper';
import type { GovernedPayload } from './lms-governed-projections.helper';
import { governedView } from './lms-governed-records.view';
import {
  GOVERNED,
  type GovernedActor,
  type GovernedFamily,
  type GovernedRow,
  type LmsGovernedAdmission,
  type LmsGovernedAuthority,
} from './lms-governed-records.contract';

/**
 * The school lock first, then every read. Read Committed, so a change committed
 * during the lock wait is seen.
 */
export function lockedWrite<T>(
  prisma: PrismaService,
  actor: GovernedActor,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await lockSchoolGrants(tx, actor.tenantId, actor.schoolId);
      const school = await tx.schools.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
        },
        select: { organization_id: true },
      });
      if (!school) throw new NotFoundException();
      return work(tx);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}

/** Asked on the writing transaction, before anything about a record is read. */
export async function assertAdmitted(
  admission: LmsGovernedAdmission,
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  family: GovernedFamily,
): Promise<void> {
  if (!(await admission.isAdmitted(actor, GOVERNED[family].operation, tx)))
    unavailable('LMS.GOVERNED.OPERATION_NOT_AVAILABLE');
}

export async function assertDrafter(
  authority: LmsGovernedAuthority,
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  personId: string,
): Promise<void> {
  if (
    !(await authority.isCurrentStaff(
      tx,
      actor.tenantId,
      actor.schoolId,
      personId,
    ))
  )
    throw new ForbiddenException({
      code: 'LMS.GOVERNED.DRAFTER_NOT_AUTHORISED',
    });
}

export async function replayedRecord(
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  intentId: string,
  request: string,
): Promise<GovernedRow | null> {
  const prior: GovernedRow | null = await tx.lms_governed_records.findFirst({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      intent_id: intentId,
    },
  });
  if (prior && prior.request !== request)
    unavailable('LMS.GOVERNED.INTENT_CONFLICT');
  return prior;
}

export const chainHead = (
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  family: GovernedFamily,
  chainId: string,
) =>
  headRecord(
    tx,
    actor.tenantId,
    actor.schoolId,
    GOVERNED[family].stored,
    chainId,
  );

/** Appends one record with its audit fact in the caller's transaction. */
export async function appendRecord(
  tx: Prisma.TransactionClient,
  actor: GovernedActor,
  family: GovernedFamily,
  data: Omit<
    Prisma.lms_governed_recordsUncheckedCreateInput,
    'tenant_id' | 'organization_id' | 'family' | 'operation_id'
  >,
  payload: GovernedPayload,
) {
  const operation = GOVERNED[family].operation;
  const row: GovernedRow = await tx.lms_governed_records.create({
    data: {
      ...data,
      ...contentColumns(payload),
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      family: GOVERNED[family].stored,
      operation_id: operation,
    },
  });
  await storeItems(tx, actor, { ...row, operation_id: operation }, payload);
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: actor.tenantId,
      school_id: actor.schoolId,
      user_id: actor.personId,
      action: `${operation}.${row.stage}`,
      resource_type: 'LmsGovernedRecord',
      resource_id: row.id,
      status: 'success',
    },
  });
  return governedView(tx, actor, row);
}
