import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_SCHOOL_APPROVERS,
  isNamedCommApprover,
  type CommSchoolApprovers,
} from '../audiences/comm-approver.port';
import {
  requireCommAuthor,
  requireCommSchool,
  type CommLifecycleActor,
} from '../audiences/comm-lifecycle.helper';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { quietHoursPolicyViews } from './comm-quiet-hours-view.helper';
import type {
  CommQuietHoursDraftPageDto,
  CommQuietHoursListQueryDto,
  CommQuietHoursPolicyPageDto,
} from './dto/comm-quiet-hours-policy.dto';

/** Reads for the two people in the lifecycle: the author and the named approver. */
@Injectable()
export class CommQuietHoursReadService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
    @Inject(COMM_SCHOOL_APPROVERS)
    private readonly approvers: CommSchoolApprovers,
  ) {}

  private async scope(
    actor: CommLifecycleActor,
    query: CommQuietHoursListQueryDto,
  ) {
    const organizationId = query.organization_id;
    await requireCommSchool(this.prisma, actor.tenantId, organizationId);
    const approver = await isNamedCommApprover(
      this.approvers,
      organizationId,
      'communication.quiet_hours',
      actor.actorId,
    );
    if (!approver) {
      await requireCommAuthor(this.grants, actor, organizationId);
    }
    const limit = query.limit ?? 25;
    const page = query.page ?? 1;
    return {
      where: { tenant_id: actor.tenantId, organization_id: organizationId },
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }

  async listDrafts(
    actor: CommLifecycleActor,
    query: CommQuietHoursListQueryDto,
  ): Promise<CommQuietHoursDraftPageDto> {
    const { where, page, limit, skip } = await this.scope(actor, query);
    const [items, total] = await Promise.all([
      this.prisma.comm_quiet_hours_policy_drafts.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.comm_quiet_hours_policy_drafts.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  async listSigned(
    actor: CommLifecycleActor,
    query: CommQuietHoursListQueryDto,
  ): Promise<CommQuietHoursPolicyPageDto> {
    const { where, page, limit, skip } = await this.scope(actor, query);
    const [rows, total] = await Promise.all([
      this.prisma.comm_quiet_hours_policies.findMany({
        where,
        orderBy: { version: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.comm_quiet_hours_policies.count({ where }),
    ]);
    const items = await quietHoursPolicyViews(this.prisma, rows, new Date());
    return { items, total, page, limit };
  }
}
