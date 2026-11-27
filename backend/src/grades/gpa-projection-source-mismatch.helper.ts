import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { applyGpaRule, type GpaSummary } from './gpa-rule-apply.helper';
import { loadCompleteGpaRows } from './grades-complete-read.helper';
import { freezeSourceRows, gpaContentAddress } from './gpa-projection.helper';
import { loadVersionedLetterScale } from './gpa-scale-points.helper';

/**
 * FR-027 (BP-BLUEPRINT-0594-001): a GPA projection generation is identified by its intent
 * and by the content address of the rule version, the scale in force and the one frozen
 * set of published results it was computed from. Before the generation is appended, the
 * source is frozen again; if the rule, the scale or any result changed in between, the
 * generation is a source mismatch. It is signalled as 409 GPA.PROJECTION.SOURCE_MISMATCH
 * naming the original generation, nothing is written, the cohorts of the two reads are
 * never mixed, no history is overwritten and the last valid projection stays readable
 * for authorized correction. Reconciliation is a new publication (new intent_id) that
 * appends the next version superseding the retained one.
 *
 * Every read here is predicated on tenant_id and student_id. gpa_projections carries no
 * school column; the caller's school scope (ADR-006) is asserted on the student by the
 * service before the first generation and before this check.
 */

export const GPA_PROJECTION_SOURCE_MISMATCH =
  ErrorCode.GPA_PROJECTION_SOURCE_MISMATCH;

export interface GpaRuleInForce {
  version_no: number;
  /** The rule's element treatments (GpaRuleService.getCurrentRule). */
  treatments: object;
}

export interface GpaGeneration {
  ruleVersionNo: number;
  address: string;
  sourceCount: number;
  summary: GpaSummary;
}

export type GpaGenerationResult =
  | { generation: GpaGeneration }
  | { refusal: Record<string, unknown> };

/**
 * Freeze one generation: scale in force (FR-010), published results only (FR-007), the
 * named rule applied (FR-007 / US-90.4) and the content address (FR-009). Returns a
 * coded refusal instead of guessing when the scale or a letter is missing.
 */
export async function freezeGpaGeneration(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  rule: GpaRuleInForce,
): Promise<GpaGenerationResult> {
  const scale = await loadVersionedLetterScale(prisma, tenantId);
  if (!scale) {
    return {
      refusal: {
        code: 'GRADING.SCALE.NOT_CONFIGURED',
        message: 'No grading scale is configured; no GPA is calculated',
      },
    };
  }
  const rows = await loadCompleteGpaRows(prisma, tenantId, studentId, {
    publishedOnly: true,
  });
  const treatments = rule.treatments as Record<string, unknown>;
  const { selected, summary } = applyGpaRule(rows, treatments, scale);
  const { frozen, unmapped } = freezeSourceRows(
    selected,
    scale,
    treatments.attempted_vs_earned,
  );
  if (unmapped.length > 0) {
    return {
      refusal: {
        code: 'GPA.SCALE.UNMAPPED_GRADE',
        message: 'A recorded letter is not defined by the scale in force',
        missing: unmapped,
      },
    };
  }
  return {
    generation: {
      ruleVersionNo: rule.version_no,
      address: gpaContentAddress({
        ruleVersionNo: rule.version_no,
        rule: treatments,
        scale,
        source: frozen,
      }),
      sourceCount: frozen.length,
      summary,
    },
  };
}

export interface GpaGenerationIdentity {
  tenantId: string;
  studentId: string;
  intentId: string;
  original: GpaGeneration;
}

/**
 * Re-freeze the source and compare it with the original generation. A changed address,
 * a changed rule version or a source that has become incomplete is a mismatch: throws
 * 409 with the original generation identity, the observed source and the retained
 * projection. Writes nothing.
 */
export async function assertGpaSourceUnchanged(
  prisma: PrismaService,
  identity: GpaGenerationIdentity,
  refreeze: () => Promise<GpaGenerationResult>,
): Promise<void> {
  let observed: GpaGenerationResult;
  try {
    observed = await refreeze();
  } catch (error) {
    // A rule that became missing or incomplete between the two reads is a changed source;
    // any other failure is not a mismatch and propagates unchanged.
    if (!(error instanceof UnprocessableEntityException)) throw error;
    const body = error.getResponse();
    observed = {
      refusal:
        typeof body === 'object' && body !== null
          ? (body as Record<string, unknown>)
          : { code: 'GPA.RULE.INCOMPLETE' },
    };
  }
  const same =
    'generation' in observed &&
    observed.generation.address === identity.original.address &&
    observed.generation.ruleVersionNo === identity.original.ruleVersionNo;
  if (same) return;

  const retained = await prisma.gpa_projections.findFirst({
    where: { tenant_id: identity.tenantId, student_id: identity.studentId },
    orderBy: { version_no: 'desc' },
    select: { id: true, version_no: true, content_address: true },
  });
  throw new ConflictException({
    code: GPA_PROJECTION_SOURCE_MISMATCH,
    message:
      'The frozen GPA source changed while this generation was being prepared; nothing was written',
    original_generation: {
      intent_id: identity.intentId,
      content_address: identity.original.address,
      rule_version_no: identity.original.ruleVersionNo,
      source_count: identity.original.sourceCount,
    },
    observed:
      'generation' in observed
        ? {
            content_address: observed.generation.address,
            rule_version_no: observed.generation.ruleVersionNo,
            source_count: observed.generation.sourceCount,
          }
        : { refusal: observed.refusal.code ?? 'incomplete' },
    retained_projection_id: retained?.id ?? null,
    retained_version_no: retained?.version_no ?? null,
    reconcile: `Generation ${identity.intentId} (${identity.original.address}) was not written. The retained projection stays current and readable. Publish again with a new intent_id to append the next version from the corrected source; the retained version is superseded with lineage, never overwritten.`,
  });
}
