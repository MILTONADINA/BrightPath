import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RecruitmentApplicationInboxQueryDto } from './recruitment-application-inbox.dto';
import {
  permittedPacketFields,
  type ApplicationRow,
} from './recruitment-application-model.helper';
import { DEFAULT_RECRUITMENT_PAGE } from './recruitment-page.dto';
import { publishedPolicyOf } from './recruitment-policy-write.helper';
import { screenApplicationCompleteness } from './recruitment-policy.helper';
import {
  asStringArray,
  scopedRequisitionWhere,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

interface InboxPolicy {
  version_no: number;
  required: string[];
}

function projectInboxItem(
  row: ApplicationRow,
  currentRevision: number,
  policy: InboxPolicy | null,
) {
  const fields = permittedPacketFields(row.fields);
  const fullName = fields.full_name;
  const completeness = policy
    ? screenApplicationCompleteness(policy.required, fields)
    : null;
  return {
    id: row.id,
    requisition_id: row.requisition_id,
    requisition_revision: row.requisition_revision,
    requisition_revision_changed: row.requisition_revision !== currentRevision,
    version: row.version,
    status: row.status,
    // The name as written is the only applicant field an inbox row shows;
    // contact data and the rest of the permitted packet stay in the packet read.
    full_name: typeof fullName === 'string' ? fullName : null,
    duplicate_review_flag: row.duplicate_review_flag,
    submitted_at: row.submitted_at.toISOString(),
    withdrawn_at: row.withdrawn_at?.toISOString() ?? null,
    // Factual completeness only: missing required fields, never a score or rank.
    completeness:
      policy && completeness
        ? {
            policy_version_no: policy.version_no,
            required_fields: policy.required,
            missing: completeness.missing,
            complete: completeness.missing.length === 0,
          }
        : null,
  };
}

/**
 * BPA-RECRUITMENT application inbox (features/feature-32-recruitment.md
 * US-32.2, API Requirements "Application inbox"). Read-only and scoped by
 * tenant and school: the requisition is resolved inside the actor's scope, a
 * reviewer the requisition declares conflicted is refused before any
 * application is read, and every application query carries the tenant, the
 * requisition's school and the requisition. Rows are ordered by submission
 * time, which is not a rank; no score, rank, recommendation or fit field exists.
 */
@Injectable()
export class RecruitmentApplicationInboxService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    actor: RequisitionActor,
    requisitionId: string,
    query: RecruitmentApplicationInboxQueryDto,
  ) {
    const requisition = await this.prisma.recruitment_requisitions.findFirst({
      where: scopedRequisitionWhere(actor, requisitionId),
      select: {
        id: true,
        organization_id: true,
        revision: true,
        conflict_declarations: true,
      },
    });
    if (!requisition) {
      // Out of scope, another tenant or a sibling school: non-disclosing 404.
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Requisition not found',
      );
    }
    if (
      asStringArray(requisition.conflict_declarations).includes(actor.userId)
    ) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_REQUISITION_ACTOR_CONFLICTED,
        'A conflicted reviewer cannot open this inbox',
      );
    }

    const limit = Math.min(query.limit ?? DEFAULT_RECRUITMENT_PAGE, 100);
    const rows = await this.prisma.recruitment_applications.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: requisition.organization_id,
        requisition_id: requisition.id,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: [{ submitted_at: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...callerCursorArgs(query.after),
    });
    const policyRow = await publishedPolicyOf(
      this.prisma,
      actor.tenantId,
      requisition.organization_id,
    );
    const policy: InboxPolicy | null = policyRow
      ? {
          version_no: policyRow.version_no,
          required: asStringArray(policyRow.required_application_fields),
        }
      : null;

    const page = rows.slice(0, limit);
    return {
      requisition_id: requisition.id,
      requisition_revision: requisition.revision,
      data: page.map((row) =>
        projectInboxItem(row, requisition.revision, policy),
      ),
      pagination: 'LIVE_KEYSET' as const,
      has_more: rows.length > limit,
      next_after: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
