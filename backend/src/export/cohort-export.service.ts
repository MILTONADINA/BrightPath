import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCohortExportCapability,
  cohortExportCapability,
} from '../common/capabilities/api-cohort-export.capabilities';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { catalogueOperationIdFor } from './api-cohort-export.helper';
import {
  COHORT_EXPORT_GRANT_TABLE,
  COHORT_EXPORT_POLICY,
  isCustodyBound,
  type CohortExportActor,
  type CohortExportGrantTable,
  type CohortExportPolicy,
} from './cohort-export-ports';
import {
  COHORT_EXPORT_JOB_SELECT,
  exportAuditRow,
  exportNotFound,
  intentReused,
  requestDigest,
  toCohortExportJobDto,
} from './cohort-export-mapping.helper';
import { clampPageSize, cohortScopeDigest } from './cohort-totals.helper';
import { cohortExportVisibleWhere } from './cohort-export-scope.helper';
import type {
  CohortExportJobDto,
  CohortExportListDto,
  CohortExportRequestDto,
} from './dto/api-cohort-export.dto';

/**
 * BPB-API-COHORT-EXPORT US-52.2 request side (FR-004, FR-005): create, read, list.
 * Every query carries tenant AND leaf AND readable-purpose predicates in the where (no
 * post-fetch filter, FR-001). State changes write their audit row in the same
 * transaction. Generation, cancel/revoke and retrieval live in sibling services.
 */
@Injectable()
export class CohortExportService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COHORT_EXPORT_POLICY) private readonly policy: CohortExportPolicy,
    @Inject(COHORT_EXPORT_GRANT_TABLE)
    private readonly grants: CohortExportGrantTable,
  ) {}

  async request(
    actor: CohortExportActor,
    dto: CohortExportRequestDto,
  ): Promise<CohortExportJobDto> {
    assertCohortExportCapability(
      actor.roles,
      cohortExportCapability(dto.purpose, 'REQUEST'),
      this.grants,
    );
    if (!scopeCoversOrganization(actor.scope, dto.organization_id)) {
      throw exportNotFound();
    }
    const policy = this.policy.forPurpose(dto.purpose);
    if (!policy || !isCustodyBound(policy)) {
      throw new DomainException(
        ErrorCode.EXPORT_PURPOSE_DISABLED,
        'This export purpose is not enabled',
      );
    }
    const digest = requestDigest({ ...dto, intent_id: undefined });
    const existing = await this.prisma.export_jobs.findFirst({
      where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      select: {
        ...COHORT_EXPORT_JOB_SELECT,
        request_digest: true,
        requester_id: true,
        organization_id: true,
      },
    });
    if (existing) {
      if (
        existing.request_digest !== digest ||
        existing.requester_id !== actor.actorId ||
        existing.organization_id !== dto.organization_id
      ) {
        throw intentReused();
      }
      return toCohortExportJobDto(existing, new Date());
    }
    const created = await this.prisma.$transaction(async (tx) => {
      const job = await tx.export_jobs.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: dto.organization_id,
          requester_id: actor.actorId,
          purpose: dto.purpose,
          catalogue_operation_id: catalogueOperationIdFor(dto.purpose),
          intent_id: dto.intent_id,
          request_digest: digest,
          state: 'REQUESTED',
          official_document: policy.official_document,
          format: dto.format,
          locale: dto.locale,
          filters: dto.filters,
          row_limit: policy.row_limit,
          byte_limit: policy.byte_limit,
          data_classes: [...policy.data_classes],
          key_custody_ref: policy.key_custody_ref,
        },
        select: COHORT_EXPORT_JOB_SELECT,
      });
      await tx.export_recipients.createMany({
        data: dto.recipient_ids.map((recipientId) => ({
          tenant_id: actor.tenantId,
          organization_id: dto.organization_id,
          export_id: job.id,
          recipient_id: recipientId,
          // Only the requester is confirmed at request time; any other named recipient
          // stays unconfirmed and cannot retrieve until confirmed (FR-015).
          confirmed_at: recipientId === actor.actorId ? new Date() : null,
        })),
      });
      await tx.audit_logs.create({
        data: exportAuditRow(
          actor.tenantId,
          dto.organization_id,
          actor.actorId,
          job.id,
          'export.requested',
          { purpose: dto.purpose, recipients: dto.recipient_ids.length },
        ),
      });
      return job;
    });
    return toCohortExportJobDto(created, new Date());
  }

  async get(
    actor: CohortExportActor,
    exportId: string,
  ): Promise<CohortExportJobDto> {
    const row = await this.prisma.export_jobs.findFirst({
      where: cohortExportVisibleWhere(actor, this.grants, { id: exportId }),
      select: COHORT_EXPORT_JOB_SELECT,
    });
    if (!row) throw exportNotFound();
    return toCohortExportJobDto(row, new Date());
  }

  /** FR-001: every predicate before take/cursor; LIVE list, so no cohort total. */
  async list(
    actor: CohortExportActor,
    limit?: number,
    cursor?: string,
  ): Promise<CohortExportListDto> {
    const take = clampPageSize(limit);
    const rows = await this.prisma.export_jobs.findMany({
      where: cohortExportVisibleWhere(
        actor,
        this.grants,
        cursor ? { id: { lt: cursor } } : {},
      ),
      select: COHORT_EXPORT_JOB_SELECT,
      orderBy: { id: 'desc' },
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const now = new Date();
    return {
      items: page.map((r) => toCohortExportJobDto(r, now)),
      page_count: page.length,
      completeness: 'LIVE',
      cohort_total: null,
      scope_digest: cohortScopeDigest(actor.tenantId, actor.scope),
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }
}
