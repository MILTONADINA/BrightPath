import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  reviewPage,
  reviewRows,
  type ReviewScope,
} from './guardian-review-read.helper';
import type { GuardianReviewDto } from './dto/guardian-review.dto';
import { applyRelationshipTransition } from './learner-relationship-transition.helper';
import { relationshipRequestDigest } from './learner-relationship-write.helper';

function deny(): never {
  new Logger('GuardianReview').warn('Guardian review denied');
  throw new ForbiddenException({ code: 'GUARDIAN_REVIEW_DENIED' });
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
      deny();
  }

  list(scope: ReviewScope, after?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.authorize(tx, scope);
      return reviewPage(await reviewRows(tx, scope, { after }), scope.actor);
    });
  }

  decide(scope: ReviewScope, body: GuardianReviewDto) {
    return this.prisma.$transaction(async (tx) => {
      await this.authorize(tx, scope);
      const { tenant, school, actor } = scope;
      const {
        relationship_id: id,
        expected_version: version,
        intent_id,
        proposal_id,
        reason,
        evidence,
      } = body;
      const digest = relationshipRequestDigest('guardian.review', actor, {
        school,
        ...body,
      });
      const prior = await tx.learner_relationship_versions.findFirst({
        where: {
          tenant_id: tenant,
          organization_id: school,
          relationship_id: id,
          intent_id,
        },
        select: { request_digest: true, state: true },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw new ConflictException();
        return { outcome: prior.state };
      }
      const [row] = await reviewRows(tx, scope, { id });
      if (!row || row.version !== version) throw new ConflictException();
      if ([row.guardian_id, row.learner_profile].includes(actor)) deny();
      if (row.state === 'disputed' && reason !== 'withdrawal')
        throw new ConflictException();
      const same = row.reason === reason && row.evidence === evidence;
      if (!proposal_id) {
        if (row.proposal_id) {
          if (same && row.proposer === actor && row.proposal_id === intent_id)
            return { outcome: 'pending' };
          throw new ConflictException();
        }
        const inserted = await tx.$executeRaw(Prisma.sql`
          INSERT INTO public.guardian_review_proposals
            (tenant_id,organization_id,relationship_id,expected_version,intent_id,proposer,reason,evidence)
          VALUES (${tenant}::uuid,${school}::uuid,${id}::uuid,${version},${intent_id}::uuid,${actor}::uuid,${reason},${evidence})
          ON CONFLICT DO NOTHING`);
        if (inserted !== 1) throw new ConflictException();
        return { outcome: 'pending' };
      }
      if (!same || proposal_id !== row.proposal_id || intent_id === proposal_id)
        throw new ConflictException();
      if (
        !row.proposer ||
        row.proposer === actor ||
        [row.guardian_id, row.learner_profile].includes(row.proposer)
      )
        deny();
      const transition = reason === 'withdrawal' ? 'revoke' : 'dispute';
      await applyRelationshipTransition(
        tx,
        {
          tenantId: tenant,
          actorUserId: actor,
          scope: { tenantWide: false, organizationIds: [school] },
        },
        id,
        {
          intent_id,
          expected_version: version,
          transition,
          evidence_ref: proposal_id,
        },
        digest,
      );
      return { outcome: transition === 'revoke' ? 'revoked' : 'disputed' };
    });
  }
}
