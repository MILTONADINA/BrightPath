import { Injectable } from '@nestjs/common';
import {
  decodeListCursorId,
  encodeListCursor,
  type ListCursorBinding,
} from '../common/bound-list-cursor.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { clampPageLimit } from '../common/page-consistency.helper';
import {
  assertLearnerAtSchool,
  loadPublishedPolicy,
  prerequisiteNotConfigured,
} from '../enrolment-create/enrolment-create-helper';
import { enrolmentGrantScope } from '../enrolment-create/enrolment-grant-scope.helper';
import { assertLearnerStatusPermitsMembership } from '../enrolment-create/enrolment-prerequisite-policy.helper';
import {
  applicationDecisionRequired,
  isUndecidedApplicationKind,
} from '../enrolment-create/enrolment-side-effect.guard';
import { PrismaService } from '../prisma/prisma.service';
import type { ListEnrolmentPrerequisiteRecordsQueryDto } from './dto/enrolment-prerequisite-reads.dto';

/**
 * FR-021: the prerequisite records of one learner that the create operation
 * would accept now. The gates run in the create operation's order, through its
 * own functions, so where create would refuse every record (no published
 * policy, learner not at the school, a status that permits no membership, no
 * published kind that is a decision) this read gives a refusal create gives and
 * never an empty page. The row predicate is
 * assertPrerequisiteAuthorized's: unconsumed, this learner and school, a
 * published kind that is a decision (FR-022). Keyset by id, newest state on
 * every page; no total is claimed.
 */
@Injectable()
export class EnrolmentPrerequisiteRecordReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    actorId: string,
    query: ListEnrolmentPrerequisiteRecordsQueryDto,
  ) {
    const { organization_id: organizationId, learner_id: learnerId } = query;
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(
      scope,
      organizationId,
      'the prerequisite school',
    );
    const binding: ListCursorBinding & { keyKind: 'id' } = {
      endpoint: 'GET /enrolment-prerequisites',
      keyKind: 'id',
      filter: { organizationId, learnerId },
      tenantId,
      schoolIds: [organizationId],
    };
    const after = decodeListCursorId(query.cursor, binding);

    const policy = await loadPublishedPolicy(
      this.prisma,
      tenantId,
      organizationId,
    );
    if (!policy) throw prerequisiteNotConfigured();
    await assertLearnerAtSchool(
      this.prisma,
      tenantId,
      organizationId,
      learnerId,
    );
    await assertLearnerStatusPermitsMembership(
      this.prisma,
      tenantId,
      organizationId,
      learnerId,
    );

    const decisionKinds = policy.prerequisiteKinds.filter(
      (kind) => !isUndecidedApplicationKind(kind),
    );
    if (decisionKinds.length === 0) throw applicationDecisionRequired();

    const take = clampPageLimit(query.limit);
    const rows = await this.prisma.enrolment_prerequisite_records.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        learner_id: learnerId,
        consumed_at: null,
        prerequisite_kind: { in: decisionKinds },
        ...(after === undefined ? {} : { id: { gt: after } }),
      },
      orderBy: { id: 'asc' },
      take: take + 1,
      select: {
        id: true,
        organization_id: true,
        learner_id: true,
        prerequisite_kind: true,
        authorized_at: true,
      },
    });
    const page = rows.slice(0, take);
    const hasMore = rows.length > take;
    return {
      data: page.map((row) => ({
        id: row.id,
        organization_id: row.organization_id,
        learner_id: row.learner_id,
        prerequisite_kind: row.prerequisite_kind,
        authorized_at: row.authorized_at.toISOString(),
        consumed: false,
      })),
      pagination: 'LIVE_KEYSET' as const,
      next_cursor: hasMore
        ? encodeListCursor(page[page.length - 1].id, binding)
        : null,
      complete: !hasMore,
    };
  }
}
