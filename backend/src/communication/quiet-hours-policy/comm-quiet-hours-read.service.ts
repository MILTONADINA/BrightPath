import { Inject, Injectable } from '@nestjs/common';
import { callerCursorArgs } from '../../common/keyset-pagination.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { COMM_PAGE_DEFAULT, keysetPage } from '../audiences/comm-keyset';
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
    return {
      where: { tenant_id: actor.tenantId, organization_id: organizationId },
      limit: query.limit ?? COMM_PAGE_DEFAULT,
    };
  }

  async listDrafts(
    actor: CommLifecycleActor,
    query: CommQuietHoursListQueryDto,
  ): Promise<CommQuietHoursDraftPageDto> {
    const { where, limit } = await this.scope(actor, query);
    const rows = await this.prisma.comm_quiet_hours_policy_drafts.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...callerCursorArgs(query.after),
      take: limit + 1,
    });
    return keysetPage(rows, limit, (row) => row.id);
  }

  async listSigned(
    actor: CommLifecycleActor,
    query: CommQuietHoursListQueryDto,
  ): Promise<CommQuietHoursPolicyPageDto> {
    const { where, limit } = await this.scope(actor, query);
    const rows = await this.prisma.comm_quiet_hours_policies.findMany({
      where,
      orderBy: [{ version: 'desc' }, { id: 'desc' }],
      ...callerCursorArgs(query.after),
      take: limit + 1,
    });
    const page = keysetPage(rows, limit, (row) => row.id);
    const items = await quietHoursPolicyViews(
      this.prisma,
      page.items,
      new Date(),
    );
    return { ...page, items };
  }
}
