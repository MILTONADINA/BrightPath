import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import {
  publishQualificationPolicy,
  qualificationAudit,
  qualificationTransaction,
} from './qualification-policy.helper';
import {
  QualificationApproverPort,
  requireApprover,
  requireProgramme,
  subjectPerson,
  qualificationScope,
} from './qualification-authority.helper';
import { assertFactDetails } from './qualification-details.helper';
import {
  qualificationFactData,
  readQualificationFact,
  type QualificationSelector,
} from './qualification-read.helper';
import {
  assertEvidence,
  canonical,
  conflict,
  denied,
  refuse,
  type FactInput,
  type PublishPolicyInput,
  type QualificationScope,
} from './qualification-contract';

/** Q5: append-only verification, independent conflict review and retained policy binding. */
@Injectable()
export class UniversityQualificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: QualificationApproverPort,
  ) {}

  async publishPolicy(
    context: UniversityAuthorizationContext,
    organizationId: string,
    input: PublishPolicyInput,
    now = new Date(),
  ) {
    const scope = qualificationScope(context, organizationId, input);
    return this.transaction(scope, (tx) =>
      publishQualificationPolicy(
        tx,
        this.approvers,
        scope,
        context.userId,
        input,
        now,
      ),
    );
  }

  async recordFact(
    context: UniversityAuthorizationContext,
    organizationId: string,
    input: FactInput,
    now = new Date(),
  ) {
    const scope = qualificationScope(context, organizationId, input);
    assertEvidence(input.reason, input.evidence);
    if (!input.criterion.trim() || input.criterion.length > 128)
      refuse('QUALIFICATION_CRITERION_INVALID');
    return this.transaction(scope, async (tx) => {
      await requireProgramme(tx, scope, input.family, input.programme_id);
      const person = await subjectPerson(
        tx,
        scope,
        input.family,
        input.subject_id,
      );
      if (input.state === 'declared') {
        if (input.family !== 'supervisor_conflict' || context.userId !== person)
          denied();
      } else {
        if (context.userId === person)
          refuse('QUALIFICATION_SELF_APPROVAL_REFUSED');
        await requireApprover(
          this.approvers,
          tx,
          scope,
          input.family,
          context.userId,
        );
      }
      const request = canonical({ input, actor: context.userId });
      const replay = await tx.university_qualification_facts.findFirst({
        where: { ...scope, intent_id: input.intent_id },
      });
      if (replay) {
        if (replay.request !== request) conflict();
        return replay;
      }
      const policy = await tx.university_qualification_policies.findFirst({
        where: {
          ...scope,
          family: input.family,
          programme_id: input.programme_id,
          effective_from: { lte: now },
        },
        orderBy: { version: 'desc' },
      });
      if (
        !policy ||
        policy.id !== input.policy_id ||
        policy.effective_to <= now
      )
        refuse('QUALIFICATION_POLICY_NOT_PUBLISHED');
      if (!policy.codes.includes(input.criterion))
        refuse('QUALIFICATION_CODE_NOT_PUBLISHED');
      if (
        input.effective_from > now ||
        input.effective_to <= now ||
        input.effective_from < policy.effective_from ||
        input.effective_to > policy.effective_to
      )
        refuse('QUALIFICATION_EVIDENCE_NOT_CURRENT');
      const prior = await tx.university_qualification_facts.findFirst({
        where: {
          ...scope,
          family: input.family,
          programme_id: input.programme_id,
          subject_id: input.subject_id,
          criterion: input.criterion,
          purpose: input.purpose,
          related_person_id: input.related_person_id,
        },
        orderBy: { version: 'desc' },
      });
      if (
        input.version !== (prior?.version ?? 0) + 1 ||
        input.supersedes_id !== (prior?.id ?? null)
      )
        conflict();
      await assertFactDetails(tx, scope, input, now);
      const row = await tx.university_qualification_facts.create({
        data: {
          ...scope,
          ...qualificationFactData(input),
          subject_person_id: person,
          actor_id: context.userId,
          request,
        },
      });
      await qualificationAudit(
        tx,
        scope,
        context.userId,
        row.id,
        'fact_recorded',
      );
      return row;
    });
  }

  /** Exact tuple read: absence/expiry/declaration remains unknown, never clear. */
  async currentFact(
    context: UniversityAuthorizationContext,
    organizationId: string,
    selector: QualificationSelector,
    now = new Date(),
  ) {
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    const scope = {
      tenant_id: context.tenantId,
      organization_id: organizationId,
    };
    return this.transaction(scope, (tx) =>
      readQualificationFact(
        tx,
        this.approvers,
        scope,
        context.userId,
        selector,
        now,
      ),
    );
  }

  private transaction<T>(
    scope: QualificationScope,
    run: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return qualificationTransaction(this.prisma, scope, run);
  }
}
