import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { IndicatorScope } from './participation-indicators.service';
import {
  PARTICIPATION_DEFINITION_APPROVER_FAMILY,
  ParticipationDefinitionApprover,
  ParticipationDefinitionApproverDirectory,
} from './participation-definition-approver.port';
import {
  DefinitionEvidence,
  DefinitionPageQuery,
  ParticipationDefinitionInput,
  ParticipationDefinitionLifecycleStore,
  assertDefinitionEvidence,
  assertDefinitionInput,
} from './participation-definition-lifecycle.helper';

/** A1-A4: institution-supplied values, append-only publication, no reevaluation. */
@Injectable()
export class ParticipationDefinitionLifecycleService {
  private readonly logger = new Logger(
    ParticipationDefinitionLifecycleService.name,
  );

  constructor(
    private readonly store: ParticipationDefinitionLifecycleStore,
    private readonly approvers: ParticipationDefinitionApprover,
    private readonly directory: ParticipationDefinitionApproverDirectory,
  ) {}

  async listDrafts(
    scope: IndicatorScope,
    actorId: string,
    query: DefinitionPageQuery,
  ) {
    await this.assertApprover(scope, actorId);
    return this.store.listDrafts(scope, query);
  }

  async listVersions(
    scope: IndicatorScope,
    actorId: string,
    query: DefinitionPageQuery,
  ) {
    await this.assertApprover(scope, actorId);
    return this.store.listVersions(scope, query);
  }

  async draft(
    scope: IndicatorScope,
    actorId: string,
    input: ParticipationDefinitionInput,
  ) {
    await this.assertApprover(scope, actorId);
    assertDefinitionInput(input);
    return this.store.createDraft(scope, {
      ...input,
      createdBy: actorId,
    });
  }

  async publish(
    scope: IndicatorScope,
    actorId: string,
    draftId: string,
    intentId: string,
    evidence: DefinitionEvidence,
    now: Date,
  ) {
    await this.assertApprover(scope, actorId);
    assertDefinitionEvidence(evidence);
    const draft = await this.store.findDraft(scope, draftId);
    if (!draft)
      throw new NotFoundException({ code: 'INDICATOR.DEFINITION.NOT_FOUND' });
    if (draft.createdBy === actorId) {
      this.logger.warn('Participation definition denied: self approval');
      throw new ForbiddenException({
        code: 'INDICATOR.DEFINITION.SELF_APPROVAL',
      });
    }
    if (!intentId || !Number.isFinite(now.getTime())) {
      throw new UnprocessableEntityException({
        code: 'INDICATOR.DEFINITION.LATER_EVALUATIONS_ONLY',
      });
    }
    return this.store.publish(
      scope,
      draft,
      { ...evidence, intentId, approvedBy: actorId, approvedAt: now },
      (tx) => this.assertApprover(scope, actorId, tx),
    );
  }

  private async assertApprover(
    scope: IndicatorScope,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const school = scope.organizationId;
    const family = PARTICIPATION_DEFINITION_APPROVER_FAMILY;
    // Spelled twice, so each ask names its family where it can be checked.
    if (
      !(await (tx
        ? this.approvers.isNamedApprover(school, family, actorId, tx)
        : this.approvers.isNamedApprover(school, family, actorId)))
    ) {
      const named = await this.directory.hasNamedApprover(school, family);
      this.logger.warn(
        'Participation definition denied: named approver required',
      );
      throw new ForbiddenException({
        code: named
          ? 'INDICATOR.DEFINITION.APPROVER_REQUIRED'
          : 'INDICATOR.DEFINITION.APPROVER_NOT_NAMED',
      });
    }
  }
}
