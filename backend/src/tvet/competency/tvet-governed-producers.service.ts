import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
} from './tvet-competency-scope';
import {
  readInvalidationReview,
  recordInvalidationReview,
  type InvalidationReview,
} from './tvet-invalidation-review.helper';
import {
  competencyRuleChoices,
  outcomeInvalidationChoices,
} from './tvet-producer-choices.helper';
import {
  describeRuleRequests,
  invalidationVoidedResults,
} from './tvet-producer-subjects.helper';
import {
  refusingProducerApprovers,
  type NamedProducerApprovers,
} from './tvet-producer-governance.helper';
import {
  listProducerRequests,
  reviewProducerRequest,
  submitProducerRequest,
} from './tvet-producer-submission.helper';
import type {
  ProducerFamily,
  ProducerReview,
  ProducerSubmission,
} from './tvet-producer-submission.types';
import {
  listCompetencyRulePublications,
  type RulePublicationHistoryQuery,
} from './tvet-rule-publication-history.helper';

export const TVET_PRODUCER_APPROVERS = Symbol('TVET_PRODUCER_APPROVERS');
/** Internal application boundary for J160/J162; callers supply authenticated
 * principal + tenant, not client-selected actor IDs. The HTTP routes are on no
 * release list. Pattern: tvet-competency-units.service.ts:36-51.
 */
@Injectable()
export class TvetGovernedProducersService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(TVET_PRODUCER_APPROVERS)
    private readonly approvers: NamedProducerApprovers = refusingProducerApprovers,
  ) {}

  async submit(
    tenantId: string,
    organizationId: string,
    input: ProducerSubmission,
    actor: TvetCompetencyActor,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    await requireTvetCompetencyStaff(this.prisma, ctx, actor.userId);
    return submitProducerRequest(this.prisma, ctx, input);
  }

  async review(
    tenantId: string,
    organizationId: string,
    input: ProducerReview,
    actor: TvetCompetencyActor,
    family?: ProducerFamily,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    const handoff = [this.prisma, ctx, input, this.approvers] as const;
    return family
      ? reviewProducerRequest(...handoff, family)
      : reviewProducerRequest(...handoff);
  }

  async requests(
    tenantId: string,
    organizationId: string,
    family: ProducerFamily,
    query: { afterId?: string; limit?: number; own?: boolean },
    actor: TvetCompetencyActor,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    const page = await listProducerRequests(
      this.prisma,
      ctx,
      family,
      query,
      this.approvers,
    );
    // An author's own list names nothing: that read needs no nomination.
    if (family !== 'competency_rule_versions' || query.own) return page;
    const data = await describeRuleRequests(this.prisma, ctx, page.data);
    return { ...page, data };
  }

  /** J162: the results one invalidation request voids, for a named approver. */
  async voidedResults(
    tenantId: string,
    organizationId: string,
    requestId: string,
    actor: TvetCompetencyActor,
    query: { afterId?: string; limit?: number },
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    const page = await invalidationVoidedResults(
      this.prisma,
      ctx,
      requestId,
      query,
      this.approvers,
    );
    return { ...page, pagination: 'LIVE_KEYSET' as const };
  }

  async rules(
    tenantId: string,
    organizationId: string,
    query: RulePublicationHistoryQuery,
    actor: TvetCompetencyActor,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    return listCompetencyRulePublications(
      this.prisma,
      ctx,
      query,
      this.approvers,
    );
  }

  async invalidation(
    tenantId: string,
    organizationId: string,
    invalidationId: string,
    actor: TvetCompetencyActor,
    beforeId?: string,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    return readInvalidationReview(
      this.prisma,
      ctx,
      invalidationId,
      this.approvers,
      beforeId,
    );
  }

  async recordReview(
    tenantId: string,
    organizationId: string,
    input: InvalidationReview,
    actor: TvetCompetencyActor,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    return recordInvalidationReview(this.prisma, ctx, input, this.approvers);
  }

  /** J160/J162 form lists; the guard has already asked the nomination. */
  async ruleChoices(
    tenantId: string,
    organizationId: string,
    actor: TvetCompetencyActor,
    programmeId?: string,
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    return competencyRuleChoices(this.prisma, ctx, programmeId);
  }

  async invalidationChoices(
    tenantId: string,
    organizationId: string,
    actor: TvetCompetencyActor,
    query: { search?: string; studentId?: string },
  ) {
    const ctx = await this.context(tenantId, organizationId, actor);
    return outcomeInvalidationChoices(this.prisma, ctx, query);
  }

  private async context(
    tenantId: string,
    organizationId: string,
    actor: TvetCompetencyActor,
  ) {
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      organizationId,
      actor,
    );
    return { ...school, actorId: actor.userId };
  }
}
