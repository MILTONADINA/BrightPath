import { Prisma } from '@prisma/client';
import {
  auditProducer,
  lockProducer,
  producerConflict,
  producerDigest,
  producerRefusal,
  refusingProducerApprovers,
  requireProducerApprover,
  validateProducerDecision,
  type NamedProducerApprovers,
  type ProducerContext,
  type ProducerDecision,
  type ProducerStore,
  type ProducerTx,
} from './tvet-producer-governance.helper';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';

export interface CompetencyRulePublication extends ProducerDecision {
  programmeId: string;
  ruleKey: string;
  baseVersion: number;
  certificationRuleVersionId: string;
  accreditorRef: string;
  /** An explicit authority-reviewed mapping, NOT an alias of certification rules. */
  mappingEvidenceRef: string;
  definition: Prisma.InputJsonObject;
}
interface PublishedRule {
  id: string;
  version_no: number;
  definition: Prisma.JsonValue;
}
/** Only NEW unit adoption checks this window. Historical derivation stays pinned. */
export function assertCompetencyPublicationCurrent(
  window: { effective_from?: Date | null; effective_until?: Date | null },
  at = new Date(),
): void {
  // Only a governed publication writes a start; both instants are columns.
  if (!window.effective_from) return;
  if (
    at.getTime() < window.effective_from.getTime() ||
    (window.effective_until && at.getTime() >= window.effective_until.getTime())
  ) {
    producerRefusal('COMPETENCY.RULE.NOT_EFFECTIVE');
  }
}
/**
 * J160 / feature 91 FR-005,008,015: append a separately approved competency
 * definition bound to exact programme + upstream authority, without migrating
 * or reclassifying an existing unit, attempt, outcome or award.
 * Pattern: institution-rules-certification.service.ts:79-107 (version append).
 */
export async function publishCompetencyRule<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  input: CompetencyRulePublication,
  approvers: NamedProducerApprovers<Tx> = refusingProducerApprovers,
): Promise<PublishedRule> {
  validateProducerDecision(input);
  if (
    !input.ruleKey.trim() ||
    !input.accreditorRef.trim() ||
    !input.mappingEvidenceRef.trim() ||
    !Number.isInteger(input.baseVersion) ||
    input.baseVersion < 0
  ) {
    producerRefusal('COMPETENCY.RULE.SOURCE_REQUIRED');
  }
  // Parse before publishing. Vocabulary, components, limits and composition are
  // institution/accreditor data; the existing parser inserts no values.
  parseTvetCompetencyRule(
    input.intentId,
    input.baseVersion + 1,
    input.definition,
  );
  const digest = producerDigest(ctx, input);
  return store.$transaction(async (tx) => {
    await lockProducer(tx, ctx, 'competency_rule_versions');
    await requireProducerApprover(
      ctx,
      'competency_rule_versions',
      input.authorId,
      approvers,
      tx,
    );
    const existing = await tx.$queryRaw<
      Array<PublishedRule & { publication_digest: string | null }>
    >(Prisma.sql`
      SELECT id, version_no, definition, publication_digest
      FROM public.competency_rule_versions
      WHERE tenant_id = ${ctx.tenantId}::uuid AND organization_id = ${ctx.organizationId}::uuid
        AND id = ${input.intentId}::uuid`);
    if (existing[0]) {
      const { publication_digest, ...published } = existing[0];
      if (publication_digest !== digest) producerConflict();
      return published;
    }
    const source = await tx.$queryRaw<
      Array<{ id: string; created_by: string }>
    >(Prisma.sql`
      SELECT c.id, c.created_by FROM public.certification_rule_versions c
      JOIN public.programs p ON p.id = c.programme_id AND p.tenant_id = c.tenant_id
        AND p.organization_id = c.organization_id
      JOIN public.regulator_authority_versions r ON r.id = c.regulator_authority_version_id
        AND r.tenant_id = c.tenant_id AND r.organization_id = c.organization_id
      JOIN public.accreditor_vocabulary_versions v ON v.id = c.accreditor_vocabulary_version_id
        AND v.tenant_id = c.tenant_id AND v.organization_id = c.organization_id
      WHERE c.tenant_id = ${ctx.tenantId}::uuid AND c.organization_id = ${ctx.organizationId}::uuid
        AND c.programme_id = ${input.programmeId}::uuid AND c.id = ${input.certificationRuleVersionId}::uuid`);
    if (!source[0]) producerRefusal('COMPETENCY.RULE.SOURCE_REQUIRED');
    if (source[0].created_by !== input.authorId)
      producerRefusal('COMPETENCY.RULE.AUTHOR_MISMATCH');
    const latest = await tx.$queryRaw<
      Array<{ id: string; version_no: number; program_id: string | null }>
    >(Prisma.sql`
      SELECT id, version_no, program_id FROM public.competency_rule_versions
      WHERE tenant_id = ${ctx.tenantId}::uuid AND organization_id = ${ctx.organizationId}::uuid
        AND rule_key = ${input.ruleKey} ORDER BY version_no DESC LIMIT 1`);
    if ((latest[0]?.version_no ?? 0) !== input.baseVersion) producerConflict();
    if (latest[0] && latest[0].program_id !== input.programmeId)
      producerConflict();
    // Ids, dates and the digest are columns; the JSON keeps the texts.
    const definition = {
      ...input.definition,
      publication: {
        mapping_evidence_ref: input.mappingEvidenceRef,
        source_evidence_ref: input.evidenceRef,
        reason: input.reason,
      },
    };
    delete (definition as Record<string, unknown>).publication_digest;
    const rows = await tx.$queryRaw<PublishedRule[]>(Prisma.sql`
      INSERT INTO public.competency_rule_versions
        (id, tenant_id, organization_id, rule_key, version_no, accreditor_ref, program_id,
         definition, approved_by, approved_at, certification_rule_version_id, author_id,
         effective_from, effective_until, publication_digest, supersedes)
      VALUES (${input.intentId}::uuid, ${ctx.tenantId}::uuid, ${ctx.organizationId}::uuid,
        ${input.ruleKey}, ${input.baseVersion + 1}, ${input.accreditorRef}, ${input.programmeId}::uuid,
        ${JSON.stringify(definition)}::jsonb, ${ctx.actorId}::uuid, now(),
        ${source[0].id}::uuid, ${input.authorId}::uuid, ${input.effectiveFrom}::timestamptz,
        ${input.effectiveUntil}::timestamptz, ${digest}, ${latest[0]?.id ?? null}::uuid)
      RETURNING id, version_no, definition`);
    await auditProducer(tx, ctx, 'competency_rule_versions', rows[0].id, {
      version: rows[0].version_no,
      source_version_id: source[0].id,
    });
    return rows[0];
  });
}
