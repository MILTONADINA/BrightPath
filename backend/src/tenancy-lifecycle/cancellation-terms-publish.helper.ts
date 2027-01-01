import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { writeLifecycleAudit } from './tenancy-lifecycle-intent.helper';

export const VIEW = {
  id: true,
  version: true,
  state: true,
  notice_period_days: true,
  appeal_period_days: true,
  reactivation_window_days: true,
  retained_paths: true,
  source_ref: true,
  valid_from: true,
  valid_to: true,
  drafted_by: true,
} as const;

const conflict = (message: string) =>
  new DomainException(ErrorCode.TENANT_CANCELLATION_CONFLICT, message);

export function readTermsVersion(
  tx: Pick<PrismaService, 'tenant_cancellation_policies'>,
  tenantId: string,
  id: string,
) {
  return tx.tenant_cancellation_policies.findFirstOrThrow({
    where: { id, tenant_id: tenantId },
    select: VIEW,
  });
}

/** FR-018b: publish the reviewed latest draft of another person. */
export function publishCancellationTerms(
  prisma: PrismaService,
  actorUserId: string,
  tenantId: string,
  versionId: string,
  reviewedVersion: number,
  recheck: (tx: Prisma.TransactionClient) => Promise<void>,
  now: Date,
) {
  return prisma.$transaction(async (tx) => {
    const planned = await beforeWrite(async () => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cancellation-terms:${tenantId}`}))`;
      await recheck(tx);
      const row = await tx.tenant_cancellation_policies.findFirst({
        where: { id: versionId, tenant_id: tenantId },
      });
      if (!row)
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Terms version not found',
        );
      if (
        row.state === 'approved' &&
        row.approved_by === actorUserId &&
        row.version === reviewedVersion
      ) {
        return { replayOf: row.id };
      }
      if (row.drafted_by === null || row.drafted_by === actorUserId) {
        throw conflict('Another person must publish this draft');
      }
      const latest = await tx.tenant_cancellation_policies.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      if (
        row.state !== 'draft' ||
        row.version !== reviewedVersion ||
        latest?.version !== reviewedVersion
      ) {
        throw conflict('The terms changed since they were reviewed');
      }
      const validFrom = row.valid_from > now ? row.valid_from : now;
      const later = await tx.tenant_cancellation_policies.findFirst({
        where: {
          tenant_id: tenantId,
          state: 'approved',
          valid_from: { gte: validFrom },
        },
        select: { id: true },
      });
      if (later) throw conflict('A published version starts later than this');
      return { validFrom };
    });
    if (planned.replayOf)
      return readTermsVersion(tx, tenantId, planned.replayOf);
    const validFrom = planned.validFrom!;
    await tx.tenant_cancellation_policies.updateMany({
      where: {
        tenant_id: tenantId,
        state: 'approved',
        OR: [{ valid_to: null }, { valid_to: { gt: validFrom } }],
      },
      data: { valid_to: validFrom },
    });
    await tx.tenant_cancellation_policies.updateMany({
      where: { id: versionId, tenant_id: tenantId, state: 'draft' },
      data: {
        state: 'approved',
        approved_by: actorUserId,
        approved_at: now,
        valid_from: validFrom,
      },
    });
    await writeLifecycleAudit(tx, {
      tenantId,
      actorUserId,
      action: 'tenant.cancellation_terms.published',
      resourceType: 'tenant_cancellation_policy',
      resourceId: versionId,
      changes: { version: reviewedVersion },
    });
    return readTermsVersion(tx, tenantId, versionId);
  });
}
