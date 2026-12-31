import { Injectable } from '@nestjs/common';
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

const VIEW = {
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
  ) {
    const { intent_id, ...terms } = dto;
    const digest = lifecycleRequestDigest('CANCELLATION_TERMS_DRAFT', terms);
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cancellation-terms:${tenantId}`}))`;
      const prior = await tx.tenant_cancellation_policies.findFirst({
        where: { tenant_id: tenantId, intent_id },
      });
      if (prior) {
        replayOrRefuse(
          { request_digest: prior.request_digest ?? '' },
          digest,
        );
        return this.one(tx, tenantId, prior.id);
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
      const row = await tx.tenant_cancellation_policies.create({
        data: {
          tenant_id: tenantId,
          version: (latest?.version ?? 0) + 1,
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

  async publish(
    actorUserId: string,
    tenantId: string,
    versionId: string,
    reviewedVersion: number,
    now = new Date(),
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`cancellation-terms:${tenantId}`}))`;
      const row = await tx.tenant_cancellation_policies.findFirst({
        where: { id: versionId, tenant_id: tenantId },
      });
      if (!row)
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Terms version not found',
        );
      if (row.state === 'approved' && row.approved_by === actorUserId) {
        return this.one(tx, tenantId, row.id);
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
      return this.one(tx, tenantId, versionId);
    });
  }

  private one(
    tx: Pick<PrismaService, 'tenant_cancellation_policies'>,
    tenantId: string,
    id: string,
  ) {
    return tx.tenant_cancellation_policies.findFirstOrThrow({
      where: { id, tenant_id: tenantId },
      select: VIEW,
    });
  }
}
