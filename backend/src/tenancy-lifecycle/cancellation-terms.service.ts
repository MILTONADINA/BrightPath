import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { beforeWrite } from '../common/errors/before-write.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';
import type { CancellationTermsDraftDto } from './dto/cancellation-terms.dto';
import {
  publishCancellationTerms,
  readTermsVersion,
  VIEW,
} from './cancellation-terms-publish.helper';

/**
 * Feature 36 FR-018b: a tenant's cancellation terms. One operator drafts,
 * another publishes; versions are append-only and at most one approved version
 * is current at any instant, which is what the owner's review reads.
 */
@Injectable()
export class CancellationTermsService {
  constructor(private readonly prisma: PrismaService) {}

  async schools(cursor?: string) {
    const rows = await this.prisma.tenants.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true },
      take: 101,
      ...callerCursorArgs(cursor),
    });
    const items = rows.slice(0, 100);
    return {
      pagination: 'LIVE_KEYSET' as const,
      items,
      next_cursor: rows.length > 100 ? items[items.length - 1].id : null,
    };
  }

  async versions(tenantId: string) {
    const items = await this.prisma.tenant_cancellation_policies.findMany({
      where: { tenant_id: tenantId },
      orderBy: { version: 'desc' },
      select: VIEW,
      take: 100,
    });
    return { items };
  }

  async draft(
    actorUserId: string,
    tenantId: string,
    dto: CancellationTermsDraftDto,
    recheck: (tx: Prisma.TransactionClient) => Promise<void>,
  ) {
    const { intent_id, ...terms } = dto;
    const digest = lifecycleRequestDigest('CANCELLATION_TERMS_DRAFT', terms);
    return this.prisma.$transaction(async (tx) => {
      const planned = await beforeWrite(async () => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cancellation-terms:${tenantId}`}))`;
        await recheck(tx);
        const prior = await tx.tenant_cancellation_policies.findFirst({
          where: { tenant_id: tenantId, intent_id },
        });
        if (prior) {
          // One intent is one person's act (FR-018c AC4).
          replayOrRefuse(
            {
              request_digest:
                prior.drafted_by === actorUserId
                  ? (prior.request_digest ?? '')
                  : '',
            },
            digest,
          );
          return { replayOf: prior.id };
        }
        const tenant = await tx.tenants.findUnique({
          where: { id: tenantId },
          select: { id: true },
        });
        if (!tenant)
          throw new DomainException(
            ErrorCode.RESOURCE_NOT_FOUND,
            'Organization not found',
          );
        const latest = await tx.tenant_cancellation_policies.findFirst({
          where: { tenant_id: tenantId },
          orderBy: { version: 'desc' },
          select: { version: true },
        });
        return { version: (latest?.version ?? 0) + 1 };
      });
      if (planned.replayOf)
        return readTermsVersion(tx, tenantId, planned.replayOf);
      const row = await tx.tenant_cancellation_policies.create({
        data: {
          tenant_id: tenantId,
          version: planned.version!,
          notice_period_days: terms.notice_period_days,
          appeal_period_days: terms.appeal_period_days,
          reactivation_window_days: terms.reactivation_window_days,
          retained_paths: terms.retained_paths,
          source_ref: terms.source_ref,
          valid_from: new Date(terms.effective_from),
          state: 'draft',
          drafted_by: actorUserId,
          intent_id,
          request_digest: digest,
        },
        select: VIEW,
      });
      await writeLifecycleAudit(tx, {
        tenantId,
        actorUserId,
        action: 'tenant.cancellation_terms.drafted',
        resourceType: 'tenant_cancellation_policy',
        resourceId: row.id,
        changes: { version: row.version },
      });
      return row;
    });
  }

  publish(
    actorUserId: string,
    tenantId: string,
    versionId: string,
    reviewedVersion: number,
    recheck: (tx: Prisma.TransactionClient) => Promise<void>,
    now = new Date(),
  ) {
    return publishCancellationTerms(
      this.prisma,
      actorUserId,
      tenantId,
      versionId,
      reviewedVersion,
      recheck,
      now,
    );
  }
}
