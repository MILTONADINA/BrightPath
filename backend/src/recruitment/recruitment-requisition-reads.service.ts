import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_RECRUITMENT_PAGE } from './recruitment-page.dto';
import { requisitionMissingParts } from './recruitment-policy.helper';
import type { RecruitmentListRequisitionsQueryDto } from './recruitment-requisition-reads.dto';
import {
  asStringArray,
  contentOf,
  toDraft,
  type RequisitionActor,
  type RequisitionRow,
} from './recruitment-requisition-model.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

function projectListItem(row: RequisitionRow) {
  const missing = requisitionMissingParts(toDraft(contentOf(row)));
  return {
    id: row.id,
    organization_id: row.organization_id,
    requisition_key: row.requisition_key,
    version_no: row.version_no,
    revision: row.revision,
    status: row.status,
    purpose: row.purpose,
    essential_criteria: asStringArray(row.essential_criteria),
    location: row.location,
    terms_ref: row.terms_ref,
    compensation_min: row.compensation_min?.toString() ?? null,
    compensation_max: row.compensation_max?.toString() ?? null,
    currency: row.currency,
    reviewer_ids: asStringArray(row.reviewer_ids),
    conflict_declarations: asStringArray(row.conflict_declarations),
    outreach_channels: asStringArray(row.outreach_channels),
    missing,
    checklist_complete: missing.length === 0,
    published_at: row.published_at?.toISOString() ?? null,
    published_by_user_id: row.published_by_user_id,
  };
}

/**
 * BPA-RECRUITMENT requisition list (features/feature-32-recruitment.md US-32.1,
 * FR-007, FR-009). Read-only and scoped by tenant and school: it lists the
 * requisition versions the actor's school scope covers, with the version, status,
 * draft revision and completeness checklist the portal list needs. It never
 * publishes, supersedes or edits, and it carries no applicant data.
 */
@Injectable()
export class RecruitmentRequisitionReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: RequisitionActor,
    query: RecruitmentListRequisitionsQueryDto,
  ) {
    const limit = Math.min(query.limit ?? DEFAULT_RECRUITMENT_PAGE, 100);
    const rows = await this.prisma.recruitment_requisitions.findMany({
      where: {
        tenant_id: actor.tenantId,
        ...(actor.scope.tenantWide
          ? {}
          : { organization_id: { in: actor.scope.organizationIds } }),
        ...(query.status ? { status: query.status } : {}),
        ...(query.requisition_key
          ? { requisition_key: query.requisition_key }
          : {}),
      },
      orderBy: [
        { requisition_key: 'asc' },
        { version_no: 'desc' },
        { id: 'asc' },
      ],
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(projectListItem),
      pagination: 'LIVE_KEYSET' as const,
      has_more: rows.length > limit,
      next_after: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
