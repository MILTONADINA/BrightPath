import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import { assertRecipientLinkSight } from './comm-audience-member.helper';
import {
  requireCommAuthor,
  requireCommSchool,
  type CommLifecycleActor,
} from './comm-lifecycle.helper';
import {
  CommAudienceCandidatePageDto,
  CommAudienceCandidateQueryDto,
} from './dto/comm-audience-candidate.dto';

interface CandidateRow {
  relationship_id: string;
  guardian_name: string;
  learner_name: string;
  total: bigint;
}

/**
 * The people a draft of one purpose may name, so no id is typed. Admission is
 * the drafter's own: the dispatch grant and sight of the school's links.
 */
@Injectable()
export class CommAudienceCandidatesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async list(
    actor: CommLifecycleActor,
    query: CommAudienceCandidateQueryDto,
  ): Promise<CommAudienceCandidatePageDto> {
    const { organization_id: schoolId, purpose } = query;
    await requireCommSchool(this.prisma, actor.tenantId, schoolId);
    await requireCommAuthor(this.grants, actor, schoolId);
    await assertRecipientLinkSight(
      this.prisma,
      actor.tenantId,
      actor.actorId,
      schoolId,
    );
    const limit = query.limit ?? 25;
    const page = query.page ?? 1;
    const now = new Date();
    const rows = await this.prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
      SELECT r.id AS relationship_id,
             concat_ws(' ', g.first_name, g.last_name) AS guardian_name,
             concat_ws(' ', s.first_name, s.last_name) AS learner_name,
             count(*) OVER () AS total
        FROM public.comm_recipient_relationships r
        JOIN public.students s
          ON s.id = r.learner_ref AND s.tenant_id = r.tenant_id
        JOIN public.guardians g
          ON g.id = r.person_ref AND g.tenant_id = r.tenant_id
       WHERE r.tenant_id = ${actor.tenantId}::uuid
         AND s.organization_id = ${schoolId}::uuid
         AND s.deleted_at IS NULL
         AND r.purpose = ${purpose}
         AND r.state IN (${Prisma.join(ACTIVE_STATES)})
         AND r.effective_from <= ${now}
         AND (r.effective_to IS NULL OR r.effective_to > ${now})
       ORDER BY s.last_name, s.first_name, r.id
       LIMIT ${limit} OFFSET ${(page - 1) * limit}`);
    return {
      items: rows.map(({ relationship_id, guardian_name, learner_name }) => ({
        relationship_id,
        guardian_name,
        learner_name,
      })),
      total: Number(rows[0]?.total ?? 0),
      page,
      limit,
    };
  }
}
