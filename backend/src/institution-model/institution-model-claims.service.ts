import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type SourceClaim,
  evaluateClassificationPromotion,
  replayClassificationAuthority,
} from '../common/graph-institution-model-policy-helper';
import {
  INSTITUTION_MODEL_SCHEMA,
  type InstitutionModelContext,
  assertInstitutionScope,
  auditInstitutionModel,
  intentConflict,
  intentDigest,
  isUniqueViolation,
} from './institution-model-scope.helper';
import { RecordSourceClaimDto } from './dto/institution-model.dto';

const feature = INSTITUTION_MODEL_SCHEMA[0];
const migration = INSTITUTION_MODEL_SCHEMA[1];

/** FR-002: source-classified claims, promoted only through the classification verdict. */
@Injectable()
export class InstitutionModelClaimsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordClaim(ctx: InstitutionModelContext, dto: RecordSourceClaimDto) {
    await assertInstitutionScope(this.prisma, ctx);
    const claim: SourceClaim = {
      claimId: dto.claim_id,
      sourceClass: dto.source_class,
      sourceTrace: dto.source_trace,
      requestedStatus: dto.requested_status,
      matrixEvidenceRef: dto.matrix_evidence_ref ?? null,
    };
    const digest = intentDigest({
      claim_id: dto.claim_id,
      source_class: dto.source_class,
      source_trace: dto.source_trace,
      requested_status: dto.requested_status ?? null,
      matrix_evidence_ref: dto.matrix_evidence_ref ?? null,
    });
    return requireAppliedSchema(feature, migration, async () => {
      const prior = await this.findByIntent(ctx, dto.intent_id);
      if (prior) {
        if (prior.intent_digest !== digest) throw intentConflict();
        return prior;
      }
      const verdict = evaluateClassificationPromotion(claim);
      if (!verdict.allowed) {
        // Refused promotions are not stored; the intent may be retried once the
        // evidence exists, and the refusal names the rule that applied.
        throw new UnprocessableEntityException({
          code: 'INSTITUTION_MODEL.CLASSIFICATION.REFUSED',
          refusal: verdict.refusal,
          source_class: verdict.sourceClass,
        });
      }
      try {
        return await this.prisma.$transaction(async (tx) => {
          const row = await tx.institution_source_claims.create({
            data: {
              tenant_id: ctx.tenantId,
              organization_id: ctx.organizationId,
              claim_id: dto.claim_id,
              source_class: dto.source_class,
              source_trace: dto.source_trace,
              requested_status: dto.requested_status ?? null,
              matrix_evidence_ref: dto.matrix_evidence_ref ?? null,
              intent_id: dto.intent_id,
              intent_digest: digest,
              created_by: ctx.userId,
            },
          });
          await auditInstitutionModel(
            tx,
            ctx,
            'institution_model.source_claim.recorded',
            'institution_source_claim',
            row.id,
            {
              source_class: dto.source_class,
              requested_status: dto.requested_status ?? null,
            },
          );
          return row;
        });
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Same intent won the race (replay), or the claim id already exists.
        const raced = await this.findByIntent(ctx, dto.intent_id);
        if (raced && raced.intent_digest === digest) return raced;
        throw intentConflict();
      }
    });
  }

  /** Re-runs the classification verdict over stored claims; returns only refusals. */
  async replay(ctx: InstitutionModelContext, limit: number, page: number) {
    await assertInstitutionScope(this.prisma, ctx);
    return requireAppliedSchema(feature, migration, async () => {
      const rows = await this.prisma.institution_source_claims.findMany({
        where: { tenant_id: ctx.tenantId, organization_id: ctx.organizationId },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          claim_id: true,
          source_class: true,
          source_trace: true,
          requested_status: true,
          matrix_evidence_ref: true,
        },
      });
      const refusals = replayClassificationAuthority(
        rows.map((row) => ({
          claimId: row.claim_id,
          sourceClass: row.source_class as SourceClaim['sourceClass'],
          sourceTrace: row.source_trace,
          requestedStatus:
            (row.requested_status as SourceClaim['requestedStatus']) ??
            undefined,
          matrixEvidenceRef: row.matrix_evidence_ref,
        })),
      );
      return {
        scanned: rows.length,
        page,
        limit,
        refusals: refusals.map((r) => ({
          claim_id: r.claimId,
          refusal: r.refusal,
          source_class: r.sourceClass,
        })),
      };
    });
  }

  private findByIntent(ctx: InstitutionModelContext, intentId: string) {
    return this.prisma.institution_source_claims.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: intentId,
      },
    });
  }
}
