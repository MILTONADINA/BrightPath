import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PROGRESSION_READ_CAPABILITIES } from '../common/capabilities/learner-membership.capabilities';
import {
  LearnerMembershipDecisionListQueryDto,
  LearnerMembershipPageQueryDto,
} from './dto/learner-membership.dto';
import { membershipResourceNotFound } from './learner-membership-errors.helper';
import {
  LearnerMembershipScope,
  LearnerMembershipScopeService,
} from './learner-membership-scope.service';
import { DECISION_SELECT, decisionView } from './progression-decision.helper';

const PAGE_DEFAULT = 25;
const PAGE_MAX = 100;

/**
 * Work queue and learner timeline reads (API Requirements, NONE effect). Every
 * query predicates tenant and leaf; foreign ids are filtered by the predicate,
 * never post-filtered. Reasons are projected only to the decider and holders of
 * `progression.reasons.read` or `progression.appeal.review` in the leaf.
 */
@Injectable()
export class ProgressionReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: LearnerMembershipScopeService,
  ) {}

  async listDecisions(
    tenantId: string,
    actorId: string,
    query: LearnerMembershipDecisionListQueryDto,
  ) {
    const scope = await this.scopes.resolveAny(
      tenantId,
      actorId,
      PROGRESSION_READ_CAPABILITIES,
    );
    const limit = Math.min(query.limit ?? PAGE_DEFAULT, PAGE_MAX);
    const rows = await this.prisma.progression_decisions.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        ...(query.kind ? { kind: query.kind } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: DECISION_SELECT,
    });
    const page = rows.slice(0, limit);
    const readsReasons = await this.readsReasons(scope);
    return {
      data: page.map((row) =>
        decisionView(row, readsReasons || row.decided_by === scope.actorId),
      ),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      complete: rows.length <= limit,
    };
  }

  /** Memberships (bounded, with completeness) plus a keyset page of decisions and their corrections. */
  async history(
    tenantId: string,
    actorId: string,
    learnerId: string,
    query: LearnerMembershipPageQueryDto,
  ) {
    const scope = await this.scopes.resolveAny(
      tenantId,
      actorId,
      PROGRESSION_READ_CAPABILITIES,
    );
    const learner = await this.prisma.students.findFirst({
      where: {
        id: learnerId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!learner) throw membershipResourceNotFound();
    const limit = Math.min(query.limit ?? PAGE_DEFAULT, PAGE_MAX);
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      learner_id: learnerId,
    };

    const memberships = await this.prisma.learner_memberships.findMany({
      where,
      orderBy: { effective_from: 'asc' },
      take: 101,
      select: {
        id: true,
        cohort_id: true,
        period_id: true,
        status: true,
        closed_reason: true,
        effective_from: true,
        effective_to: true,
        prior_membership_id: true,
        origin: true,
      },
    });
    const decisions = await this.prisma.progression_decisions.findMany({
      where: {
        ...where,
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: DECISION_SELECT,
    });
    const page = decisions.slice(0, limit);
    const corrections =
      await this.prisma.progression_decision_corrections.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          decision_id: { in: page.map((d) => d.id) },
        },
        orderBy: { created_at: 'asc' },
        take: 101,
        select: {
          id: true,
          decision_id: true,
          kind: true,
          outcome: true,
          replacement_decision_id: true,
          created_at: true,
        },
      });
    const readsReasons = await this.readsReasons(scope);
    return {
      memberships: memberships.slice(0, 100).map((m) => ({
        ...m,
        effective_from: m.effective_from.toISOString().slice(0, 10),
        effective_to: m.effective_to
          ? m.effective_to.toISOString().slice(0, 10)
          : null,
      })),
      memberships_complete: memberships.length <= 100,
      decisions: page.map((row) =>
        decisionView(row, readsReasons || row.decided_by === scope.actorId),
      ),
      corrections: corrections
        .slice(0, 100)
        .map((c) => ({ ...c, created_at: c.created_at.toISOString() })),
      corrections_complete: corrections.length <= 100,
      next_cursor: decisions.length > limit ? page[page.length - 1].id : null,
      complete: decisions.length <= limit,
    };
  }

  private async readsReasons(scope: LearnerMembershipScope): Promise<boolean> {
    return (
      (await this.scopes.holdsInLeaf(scope, 'progression.reasons.read')) ||
      (await this.scopes.holdsInLeaf(scope, 'progression.appeal.review'))
    );
  }
}
