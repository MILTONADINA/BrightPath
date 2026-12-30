import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  policyUnavailable,
  type AttendanceApproverFamily,
  type AttendanceNamedApprovers,
} from '../tertiary-attendance/tertiary-attendance-policy.helper';
import {
  tertiaryNotFound,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';

/**
 * Shared plumbing of the governed lifecycles behind the attendance decision
 * tables. Prisma is service_role: every statement names tenant and school.
 */

/** One transaction in UTC; the pg adapter sends instants without an offset. */
export function lifecycleTransaction<T>(
  prisma: PrismaService,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw(Prisma.sql`SET LOCAL TIME ZONE 'UTC'`);
      return run(tx);
    },
    { isolationLevel: 'ReadCommitted' },
  );
}

/** Serialises the writers of one school; a foreign school is "Not found". */
export async function lockSchool(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  actor: TertiaryActor,
): Promise<void> {
  const rows = await tx.$queryRaw<{ organization_id: string }[]>(Prisma.sql`
    SELECT organization_id FROM public.schools
    WHERE tenant_id = ${actor.tenantId}::uuid
      AND organization_id = ${actor.organizationId}::uuid
    FOR UPDATE`);
  if (rows.length !== 1) throw tertiaryNotFound();
}

/** The database clock, read after the caller's locks are held. */
export async function databaseNow(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
): Promise<Date> {
  const rows = await tx.$queryRaw<{ now: Date | string }[]>(
    Prisma.sql`SELECT clock_timestamp() AS now`,
  );
  return new Date(rows[0].now);
}

/**
 * Only a person the school named for this family; no role implies it. A write
 * asks again on its own transaction, before it takes any row lock.
 */
export async function requireNamedApprover(
  approvers: AttendanceNamedApprovers,
  actor: TertiaryActor,
  family: AttendanceApproverFamily,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const named = await approvers.isNamedApprover(
    actor.organizationId,
    family,
    actor.userId,
    tx,
  );
  if (!named)
    policyUnavailable('Invite and name an approver for this record family', {
      action: 'invite_and_name_approver',
      family,
      organizationId: actor.organizationId,
    });
}

/** Nobody acts on themselves. */
export function requireAnotherPerson(
  actorId: string,
  subjectId: string,
  family: AttendanceApproverFamily,
): void {
  if (actorId === subjectId)
    policyUnavailable('Nobody approves their own record', {
      action: 'ask_another_approver',
      family,
    });
}
