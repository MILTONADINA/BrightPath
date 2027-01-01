import { financeForbidden } from '../finance-refusal';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { OperationDecisionDraftDto } from './dto/operation-decision.dto';
import {
  decisionTerms,
  decisionView,
  scoped,
} from './operation-decision-rows.helper';
import { requireConnectorText } from '../../common/connector-text.helper';
import { recordDecisionAct } from './operation-decision-audit.helper';

import { holdsCapability } from '../../auth/role-grants/school-capability-holding.helper';

type DecisionActor = SchoolGrantActor & { proven: boolean };
async function recheck(
  tx: Prisma.TransactionClient,
  actor: DecisionActor,
  school: string,
  step: 'draft' | 'publish',
) {
  if (
    !(await holdsCapability(
      actor.tenantId,
      school,
      `finance.provider_decision.${step}`,
      actor.userId,
      new Date(),
      tx,
      actor.proven,
    ))
  )
    throw financeForbidden('The permission for this act has ended.');
}

const conflict = (code: string, message: string) =>
  new ConflictException({ code, message });

/**
 * Feature 75 operation decisions: one holder drafts, another publishes, a
 * publisher revokes once. A change is a revocation plus a new decision.
 */
@Injectable()
export class OperationDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async draft(actor: DecisionActor, dto: OperationDecisionDraftDto) {
    const { intent_id, organization_id, ...payload } = dto;
    if (!actor.scope.organizationIds.includes(organization_id)) {
      throw new NotFoundException('Record not found');
    }
    requireConnectorText(payload.product_version, payload.account_ref);
    if (new Date(payload.valid_to) <= new Date(payload.valid_from)) {
      throw new BadRequestException('valid_to must be after valid_from');
    }
    if (payload.operation !== 'TOKENIZE' && !payload.currency) {
      throw new BadRequestException('currency is required');
    }
    const prior =
      await this.prisma.provider_operation_decision_drafts.findFirst({
        where: { tenant_id: actor.tenantId, organization_id, intent_id },
      });
    if (prior) {
      if (
        prior.drafted_by !== actor.userId ||
        prior.organization_id !== organization_id ||
        JSON.stringify(decisionTerms(prior)) !==
          JSON.stringify(decisionTerms(payload))
      ) {
        throw conflict('INTENT_CONFLICT', 'intent_id already used');
      }
      return decisionView(prior);
    }
    return this.prisma.$transaction(async (tx) => {
      await recheck(tx, actor, organization_id, 'draft');
      const row = await tx.provider_operation_decision_drafts.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id,
          intent_id,
          drafted_by: actor.userId,
          ...decisionTerms(payload),
        },
      });
      await recordDecisionAct(
        this.audit,
        tx,
        actor,
        'CREATE',
        row.id,
        organization_id,
      );
      return decisionView(row);
    });
  }

  async publish(actor: DecisionActor, draftId: string) {
    return this.prisma.$transaction(
      async (tx) => {
        const draft = await tx.provider_operation_decision_drafts.findFirst({
          where: { id: draftId, ...scoped(actor) },
        });
        if (!draft) throw new NotFoundException('Record not found');
        if (draft.published_at) {
          throw conflict('OPERATION.DECISION.PUBLISHED', 'Already published');
        }
        if (draft.drafted_by === actor.userId) {
          throw conflict(
            'OPERATION.DECISION.APPROVAL_CONFLICT',
            'A second person must publish the draft',
          );
        }
        await recheck(tx, actor, draft.organization_id, 'publish');
        requireConnectorText(draft.product_version, draft.account_ref);
        const decision = await tx.provider_operation_decisions.create({
          data: {
            ...decisionTerms(draft),
            family: 'MONEY',
            tenant_id: actor.tenantId,
            organization_id: draft.organization_id,
            created_by: actor.userId,
          },
        });
        const marked = await tx.provider_operation_decision_drafts.updateMany({
          where: {
            id: draftId,
            tenant_id: actor.tenantId,
            organization_id: draft.organization_id,
            published_at: null,
          },
          data: {
            published_at: new Date(),
            published_by: actor.userId,
            decision_id: decision.id,
          },
        });
        if (marked.count !== 1) {
          throw conflict('OPERATION.DECISION.PUBLISHED', 'Already published');
        }
        await recordDecisionAct(
          this.audit,
          tx,
          actor,
          'CREATE',
          decision.id,
          decision.organization_id,
        );
        return decisionView(decision);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async revoke(actor: DecisionActor, id: string, reason: string) {
    requireConnectorText(reason);
    const where = { id, family: 'MONEY', ...scoped(actor) };
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.provider_operation_decisions.findFirst({ where });
      if (!target) throw new NotFoundException('Record not found');
      await recheck(tx, actor, target.organization_id, 'publish');
      const changed = await tx.provider_operation_decisions.updateMany({
        where: { ...where, revoked_at: null },
        data: {
          revoked_at: new Date(),
          revoked_by: actor.userId,
          revocation_reason: reason,
        },
      });
      const row = await tx.provider_operation_decisions.findFirst({ where });
      if (!row) throw new NotFoundException('Record not found');
      if (changed.count === 0) {
        throw conflict('OPERATION.DECISION.REVOKED', 'Already revoked');
      }
      await recordDecisionAct(
        this.audit,
        tx,
        actor,
        'UPDATE',
        id,
        row.organization_id,
      );
      return decisionView(row);
    });
  }
}
