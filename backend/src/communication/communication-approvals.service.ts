import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewApprovalDto, CreateApprovalDto } from './dto/comm-approval.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  CommunicationPageQuery,
  listMessageApprovalPage,
} from './communication-list-pagination.helper';
import {
  approvalExistsInScope,
  createApprovalInScope,
  reviewApprovalInScope,
  type ApprovalRouteAuthority,
} from './communication-approval-scope.helper';

/**
 * Message approval queue. Tenant-scoped on top of RLS. `message_id` references
 * communication_templates (an approval gates a template), so the preview comes
 * from the template body; `requested_by` references the auth user (= profile
 * id), joined to profiles for the display name. The template join happens in
 * the scoped page query before pagination; the profile join is a bounded,
 * tenant-scoped query. The portal maps `communication.body` and
 * `requested_by_profile.full_name`.
 */
@Injectable()
export class CommunicationApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: CommunicationPageQuery & { status?: string } = {},
  ) {
    const page = await listMessageApprovalPage(
      this.prisma,
      tenantId,
      query.status ?? 'pending',
      query,
      scope,
    );
    const approvals = page.data;
    if (approvals.length === 0) return page;

    const requesterIds = [
      ...new Set(
        approvals.map((a) => a.requested_by).filter((v): v is string => !!v),
      ),
    ];

    const profiles = requesterIds.length
      ? await this.prisma.profiles.findMany({
          where: { id: { in: requesterIds }, tenant_id: tenantId },
          select: { id: true, full_name: true },
          take: requesterIds.length, // bounded by the in-list
        })
      : [];

    const nameById = new Map(profiles.map((p) => [p.id, p.full_name]));

    const data = approvals.map((approval) => {
      const { _template_body, _template_subject, ...row } = approval;
      return {
        ...row,
        created_at: row.created_at?.toISOString() ?? null,
        updated_at: row.updated_at?.toISOString() ?? null,
        reviewed_at: row.reviewed_at?.toISOString() ?? null,
        expires_at: row.expires_at?.toISOString() ?? null,
        communication: {
          body: _template_body ?? '',
          subject: _template_subject ?? '',
          // Approvals gate a template, which has no per-message recipients.
          recipients: [{ count: 0 }],
        },
        requested_by_profile: {
          full_name: row.requested_by
            ? (nameById.get(row.requested_by) ?? null)
            : null,
        },
      };
    });
    return { ...page, data };
  }

  async create(
    tenantId: string,
    authority: ApprovalRouteAuthority,
    dto: CreateApprovalDto,
  ) {
    const row = await createApprovalInScope(this.prisma, {
      tenantId,
      authority,
      messageId: dto.messageId,
      reviewerRole: dto.reviewerRole,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    });
    if (!row) {
      throw new NotFoundException('Communication template not found');
    }
    return {
      ...row,
      created_at: row.created_at?.toISOString() ?? null,
      updated_at: row.updated_at?.toISOString() ?? null,
      expires_at: row.expires_at?.toISOString() ?? null,
    };
  }

  async review(
    tenantId: string,
    id: string,
    authority: ApprovalRouteAuthority,
    dto: ReviewApprovalDto,
  ) {
    const row = await reviewApprovalInScope(this.prisma, {
      tenantId,
      approvalId: id,
      decision: dto.status,
      rejectionReason: dto.rejectionReason,
      authority,
    });
    if (row) return row;
    if (
      !(await approvalExistsInScope(
        this.prisma,
        tenantId,
        id,
        authority.organizationScope,
      ))
    ) {
      throw new NotFoundException(`Message approval ${id} not found`);
    }
    throw new ConflictException(
      'Message approval is no longer eligible for this reviewer',
    );
  }
}
