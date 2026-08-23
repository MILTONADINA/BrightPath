import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewApprovalDto, CreateApprovalDto } from './dto/comm-approval.dto';
import {
  CommunicationPageQuery,
  listMessageApprovalPage,
} from './communication-list-pagination.helper';

/**
 * Message approval queue. Tenant-scoped on top of RLS. `message_id` references
 * communication_templates (an approval gates a template), so the preview comes
 * from the template body; `requested_by` references the auth user (= profile
 * id), joined to profiles for the display name. Both joins are secondary
 * tenant-scoped queries — no Prisma relations on these tables. The portal maps
 * `communication.body` and `requested_by_profile.full_name`.
 */
@Injectable()
export class CommunicationApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    query: CommunicationPageQuery & { status?: string } = {},
  ) {
    const page = await listMessageApprovalPage(
      this.prisma,
      tenantId,
      query.status ?? 'pending',
      query,
    );
    const approvals = page.data;
    if (approvals.length === 0) return page;

    const templateIds = [
      ...new Set(
        approvals.map((a) => a.message_id).filter((v): v is string => !!v),
      ),
    ];
    const requesterIds = [
      ...new Set(
        approvals.map((a) => a.requested_by).filter((v): v is string => !!v),
      ),
    ];

    const [templates, profiles] = await Promise.all([
      templateIds.length
        ? this.prisma.communication_templates.findMany({
            where: { tenant_id: tenantId, id: { in: templateIds } },
            select: { id: true, body_template: true, template_name: true },
            take: templateIds.length, // bounded by the in-list
          })
        : Promise.resolve([]),
      requesterIds.length
        ? this.prisma.profiles.findMany({
            where: { id: { in: requesterIds }, tenant_id: tenantId },
            select: { id: true, full_name: true },
            take: requesterIds.length, // bounded by the in-list
          })
        : Promise.resolve([]),
    ]);

    const tplById = new Map(templates.map((t) => [t.id, t]));
    const nameById = new Map(profiles.map((p) => [p.id, p.full_name]));

    const data = approvals.map((a) => {
      const tpl = a.message_id ? tplById.get(a.message_id) : undefined;
      return {
        ...a,
        created_at: a.created_at?.toISOString() ?? null,
        updated_at: a.updated_at?.toISOString() ?? null,
        reviewed_at: a.reviewed_at?.toISOString() ?? null,
        expires_at: a.expires_at?.toISOString() ?? null,
        communication: {
          body: tpl?.body_template ?? '',
          subject: tpl?.template_name ?? '',
          // Approvals gate a template, which has no per-message recipients.
          recipients: [{ count: 0 }],
        },
        requested_by_profile: {
          full_name: a.requested_by
            ? (nameById.get(a.requested_by) ?? null)
            : null,
        },
      };
    });
    return { ...page, data };
  }

  async create(tenantId: string, requestedBy: string, dto: CreateApprovalDto) {
    const template = await this.prisma.communication_templates.findFirst({
      where: { id: dto.messageId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!template)
      throw new NotFoundException('Communication template not found');
    const row = await this.prisma.message_approvals.create({
      data: {
        tenant_id: tenantId,
        message_id: dto.messageId,
        requested_by: requestedBy,
        reviewer_role: dto.reviewerRole,
        status: 'pending',
        expires_at: dto.expiresAt ? new Date(dto.expiresAt) : null,
      },
    });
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
    reviewerId: string,
    dto: ReviewApprovalDto,
  ) {
    const found = await this.prisma.message_approvals.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Message approval ${id} not found`);
    // TOCTOU: atomic compare-and-set keyed on status='pending'. A concurrent
    // review between the existence read and this write makes count===0 -> 409
    // (no double-review overwriting the first reviewer's verdict).
    const claimed = await this.prisma.message_approvals.updateMany({
      where: { id, tenant_id: tenantId, status: 'pending' },
      data: {
        status: dto.status,
        reviewed_by: reviewerId,
        reviewed_at: new Date(),
        rejection_reason: dto.rejectionReason ?? null,
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new ConflictException('Message approval has already been reviewed');
    }
    const row = await this.prisma.message_approvals.findFirst({
      where: { id, tenant_id: tenantId },
    });
    return { ...row };
  }
}
