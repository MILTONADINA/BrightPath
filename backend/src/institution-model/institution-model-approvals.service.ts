import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type InstitutionOutcome,
  type OutcomeApproval,
  type OutcomeVerdict,
  evaluateOutcomeApproval,
} from '../common/graph-institution-model-policy-helper';
import {
  INSTITUTION_MODEL_SCHEMA,
  type InstitutionModelContext,
  assertInstitutionScope,
  auditInstitutionModel,
  intentConflict,
  intentDigest,
} from './institution-model-scope.helper';
import { RecordOutcomeApprovalDto } from './dto/institution-model.dto';

const feature = INSTITUTION_MODEL_SCHEMA[0];
const migration = INSTITUTION_MODEL_SCHEMA[1];

/** FR-001: each outcome is approved on its own; a family approval never inherits. */
@Injectable()
export class InstitutionModelApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordApproval(
    ctx: InstitutionModelContext,
    dto: RecordOutcomeApprovalDto,
  ) {
    await assertInstitutionScope(this.prisma, ctx);
    const digest = intentDigest({
      outcome: dto.outcome,
      scope: dto.scope,
      status: dto.status,
    });
    return requireAppliedSchema(feature, migration, async () => {
      const prior = await this.prisma.institution_outcome_approvals.findFirst({
        where: {
          tenant_id: ctx.tenantId,
          organization_id: ctx.organizationId,
          intent_id: dto.intent_id,
        },
      });
      if (prior) {
        if (prior.intent_digest !== digest) throw intentConflict();
        return prior;
      }
      return this.prisma.$transaction(async (tx) => {
        const row = await tx.institution_outcome_approvals.create({
          data: {
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
            outcome: dto.outcome,
            scope: dto.scope,
            status: dto.status,
            intent_id: dto.intent_id,
            intent_digest: digest,
            created_by: ctx.userId,
          },
        });
        await auditInstitutionModel(
          tx,
          ctx,
          'institution_model.outcome_approval.recorded',
          'institution_outcome_approval',
          row.id,
          { outcome: dto.outcome, scope: dto.scope, status: dto.status },
        );
        return row;
      });
    });
  }

  /**
   * Access verdict for one outcome. Reads only the latest exact decision for
   * that outcome and any approved family-scoped row, both within the school.
   */
  async accessFor(
    ctx: InstitutionModelContext,
    outcome: InstitutionOutcome,
  ): Promise<OutcomeVerdict & { outcome: InstitutionOutcome }> {
    await assertInstitutionScope(this.prisma, ctx);
    return requireAppliedSchema(feature, migration, async () => {
      const scopeWhere = {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
      };
      const [exact, family] = await Promise.all([
        this.prisma.institution_outcome_approvals.findFirst({
          where: { ...scopeWhere, outcome, scope: 'outcome' },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          select: { outcome: true, scope: true, status: true },
        }),
        this.prisma.institution_outcome_approvals.findFirst({
          where: { ...scopeWhere, scope: 'family', status: 'approved' },
          select: { outcome: true, scope: true, status: true },
        }),
      ]);
      const approvals: OutcomeApproval[] = [exact, family]
        .filter((row): row is NonNullable<typeof row> => row !== null)
        .map((row) => ({
          outcome: row.outcome,
          scope: row.scope as OutcomeApproval['scope'],
          status: row.status as OutcomeApproval['status'],
        }));
      return { outcome, ...evaluateOutcomeApproval(outcome, approvals) };
    });
  }
}
