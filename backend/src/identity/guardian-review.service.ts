import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import { beforeWrite } from '../common/errors/before-write.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import { PrismaService } from '../prisma/prisma.service';
import { decideCase, denyReview } from './guardian-review-decide.helper';
import {
  caseRows,
  pageSize,
  pairRows,
  type CaseRow,
  type ReviewScope,
} from './guardian-review-read.helper';
import type {
  GuardianAccessPausedQueryDto,
  GuardianReviewDto,
  ReviewQueryDto,
} from './dto/guardian-review.dto';
import { relationshipRequestDigest } from './learner-relationship-write.helper';

/** What this reviewer may do with the case; the write path decides again. */
function caseItem(row: CaseRow, actor: string) {
  const held = row.state === 'held';
  const ended = row.state === 'ended';
  const proposer = row.proposed_by;
  const otherThanHolder = !row.participated && row.held_by !== actor;
  return {
    case_id: row.id,
    version: row.version,
    state: row.state,
    learner: row.learner ?? 'Learner not identified',
    guardian: row.guardian ?? 'Guardian not identified',
    overdue: row.overdue,
    waiting: Boolean(proposer),
    reason: row.reason ?? undefined,
    evidence: row.evidence ?? undefined,
    new_person_added: row.new_person_added,
    same_contact: row.same_contact,
    suspended_pickups: row.suspended_pickups,
    companions: row.companions,
    can_hold: !held && !ended,
    can_propose: !proposer && !ended,
    can_withdraw: proposer === actor,
    can_reject: Boolean(proposer) && proposer !== actor,
    can_confirm: Boolean(proposer) && proposer !== actor && otherThanHolder,
    can_lift:
      held &&
      otherThanHolder &&
      proposer !== actor &&
      Boolean(row.learner && row.guardian),
  };
}

/** One row more than asked was read; it only says that more exist. */
function page<R, T>(
  rows: R[],
  limit: number | undefined,
  item: (row: R) => T,
  key: (row: R) => string,
) {
  const size = pageSize(limit);
  const kept = rows.slice(0, size);
  const more = rows.length > size;
  return {
    items: kept.map(item),
    complete: !more,
    next_cursor: more ? key(kept[kept.length - 1]) : null,
    pagination: 'LIVE_KEYSET' as const,
  };
}

@Injectable()
export class GuardianReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: NamedApproverService,
  ) {}

  private async authorize(
    tx: Prisma.TransactionClient,
    { tenant, school, actor }: ReviewScope,
  ) {
    await this.grants.requireNamedApproverInTransaction(
      tx,
      tenant,
      school,
      'guardian_review',
      actor,
    );
    // Nomination membership can include legacy labels; require stored staff membership too.
    const now = await databaseNow(tx);
    if (!now || !(await isStaffMemberOfSchool(tenant, school, actor, now, tx)))
      denyReview();
  }

  list(scope: ReviewScope, query: ReviewQueryDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.authorize(tx, scope);
      if (query.view === 'links')
        return page(
          await pairRows(tx, scope, query),
          query.limit,
          (r) => ({
            learner_id: r.learner_id,
            party_type: r.party_type,
            party_id: r.party_id,
            learner: r.learner ?? 'Learner not identified',
            guardian: r.guardian ?? 'Guardian not identified',
            same_contact: r.same_contact,
          }),
          (r) => r.key,
        );
      return page(
        await caseRows(tx, scope, query),
        query.limit,
        (r) => caseItem(r, scope.actor),
        (r) => r.id,
      );
    });
  }

  checkDecisionScope(scope: ReviewScope, body?: GuardianReviewDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.authorize(tx, scope);
      const id = body?.case_id || body?.learner_id;
      // Invalid identifiers cannot match a cached valid request. Leave them to the pipe.
      if (typeof id !== 'string' || !isUUID(id)) return;
      const learner = body?.case_id
        ? Prisma.sql`(SELECT learner_id FROM public.guardian_link_cases
            WHERE tenant_id=${scope.tenant}::uuid AND id=${id}::uuid)`
        : Prisma.sql`${id}::uuid`;
      const [current] = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.students WHERE tenant_id=${scope.tenant}::uuid
          AND organization_id=${scope.school}::uuid AND id=${learner}
          AND deleted_at IS NULL FOR SHARE`);
      if (!current)
        throw new ConflictException({ code: 'GUARDIAN_REVIEW_CONFLICT' });
    });
  }

  decide(scope: ReviewScope, body: GuardianReviewDto) {
    return this.prisma.$transaction(async (tx) => {
      const { digest, prior } = await beforeWrite(async () => {
        await this.authorize(tx, scope);
        const digest = relationshipRequestDigest(
          'guardian.review',
          scope.actor,
          {
            school: scope.school,
            ...body,
          },
        );
        const [prior] = await tx.$queryRaw<
          { request_digest: string; state: string }[]
        >(Prisma.sql`
        SELECT e.request_digest, c.state FROM public.guardian_link_case_events e
        JOIN public.guardian_link_cases c ON c.tenant_id=e.tenant_id AND c.id=e.case_id
        JOIN public.students s ON s.tenant_id=c.tenant_id AND s.id=c.learner_id
        WHERE e.tenant_id=${scope.tenant}::uuid AND s.organization_id=${scope.school}::uuid
          AND coalesce(e.deciding_school_id,e.organization_id)=${scope.school}::uuid
          AND s.deleted_at IS NULL AND e.intent_id=${body.intent_id}::uuid FOR SHARE OF s`);
        if (prior && prior.request_digest !== digest)
          throw new ConflictException();
        return { digest, prior };
      });
      if (!prior) return decideCase(tx, scope, body, digest);
      return { outcome: prior.state };
    });
  }

  /** The held person learns that access is paused, never why. */
  async paused(
    tenant: string,
    actor: string,
    query: GuardianAccessPausedQueryDto,
  ) {
    const rows = await this.prisma.$queryRaw<
      { id: string; learner: string }[]
    >(Prisma.sql`
      SELECT c.id, concat_ws(' ',s.first_name,s.last_name) AS learner
      FROM public.guardian_link_cases c
      JOIN public.students s ON s.tenant_id=c.tenant_id AND s.id=c.learner_id
      WHERE c.tenant_id=${tenant}::uuid AND c.state='held'
        AND (c.user_id=${actor}::uuid OR EXISTS (SELECT 1 FROM public.guardians g
          WHERE c.party_type='guardian' AND g.tenant_id=c.tenant_id AND g.id=c.party_id
            AND g.user_id=${actor}::uuid))
        ${query.after ? Prisma.sql`AND c.id > ${query.after}::uuid` : Prisma.empty}
      ORDER BY c.id LIMIT ${pageSize(query.limit) + 1}`);
    return page(
      rows,
      query.limit,
      (r) => ({ learner: r.learner }),
      (r) => r.id,
    );
  }
}
