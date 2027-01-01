/** J160: a validated request body as the draft row stores it. */
import type { Prisma } from '@prisma/client';
import type {
  InstitutionRulesCertificationDraftDto,
  InstitutionRulesRegulatorDraftDto,
  InstitutionRulesVocabularyDraftDto,
} from './dto/institution-rules-drafts.dto';
import type { DraftInput } from './institution-rules-drafts.families';
import { assertTvetProgrammeInLeaf } from './institution-rules-programme.helper';
import type {
  Db,
  InstitutionRulesContext,
} from './institution-rules-scope.helper';
import {
  selectedRegulatorVersionId,
  selectedVocabulary,
} from './institution-rules-selection.helper';
import {
  assertCompositionRule,
  assertVocabulary,
} from './institution-rules-shapes.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const common = (dto: {
  intent_id: string;
  base_version_no: number;
  source_document_ref: string;
  source_document_date: string;
}) => ({
  intentId: dto.intent_id,
  baseVersionNo: dto.base_version_no,
  sourceDocumentRef: dto.source_document_ref.trim(),
  sourceDocumentDate: dto.source_document_date.slice(0, 10),
});

export function regulatorDraftInput(
  dto: InstitutionRulesRegulatorDraftDto,
): DraftInput {
  return {
    ...common(dto),
    subjectName: dto.regulator_name.trim(),
    content: {
      jurisdiction_country: dto.jurisdiction_country,
      effective_from: dto.effective_from.slice(0, 10),
    },
  };
}

export function vocabularyDraftInput(
  dto: InstitutionRulesVocabularyDraftDto,
): DraftInput {
  const competencies = dto.competencies.map((c) => ({
    code: c.code.trim(),
    title: c.title.trim(),
    status: c.status,
  }));
  const resultTerms = dto.result_terms.map((t) => ({
    term: t.term.trim(),
    label: t.label.trim(),
  }));
  assertVocabulary(competencies, resultTerms);
  return {
    ...common(dto),
    subjectName: dto.accreditor_name.trim(),
    content: { competencies, result_terms: resultTerms },
  };
}

export function certificationDraftInput(
  dto: InstitutionRulesCertificationDraftDto,
): DraftInput {
  if (!dto.composition_rule) {
    throw new DomainException(
      ErrorCode.INSTITUTION_RULE_INCOMPLETE,
      'The selected authority must supply the composition rule',
      { missing: ['composition_rule'] },
    );
  }
  return {
    ...common(dto),
    subjectName: null,
    content: {
      regulator_authority_version_id:
        dto.regulator_authority_version_id ?? null,
      accreditor_vocabulary_version_id:
        dto.accreditor_vocabulary_version_id ?? null,
      composition_rule: JSON.parse(
        JSON.stringify(dto.composition_rule),
      ) as Prisma.InputJsonObject,
    },
  };
}

/**
 * The selected versions and the programme belong to the acting school. The
 * answer names them, so the second person reads names and not ids.
 */
export async function certificationReferences(
  db: Db,
  ctx: InstitutionRulesContext,
  programmeId: string,
  content: Prisma.InputJsonObject,
): Promise<{ subjectName: string; content: Prisma.InputJsonObject }> {
  await assertTvetProgrammeInLeaf(db, ctx, programmeId);
  const regulatorId = await selectedRegulatorVersionId(
    db,
    ctx,
    content.regulator_authority_version_id as string | null,
  );
  const vocabulary = await selectedVocabulary(
    db,
    ctx,
    content.accreditor_vocabulary_version_id as string | null,
  );
  const composition = assertCompositionRule(
    content.composition_rule,
    vocabulary.result_terms,
  );
  const scope = {
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
  };
  const programme = await db.programs.findFirst({
    where: { ...scope, id: programmeId },
    select: { program_name: true },
  });
  const regulator = await db.regulator_authority_versions.findFirst({
    where: { ...scope, id: regulatorId },
    select: { regulator_name: true, version_no: true },
  });
  const accreditor = await db.accreditor_vocabulary_versions.findFirst({
    where: { ...scope, id: vocabulary.id },
    select: { accreditor_name: true, version_no: true },
  });
  return {
    subjectName: programme?.program_name ?? '',
    content: {
      regulator_authority_version_id: regulatorId,
      accreditor_vocabulary_version_id: vocabulary.id,
      regulator_label: `${regulator?.regulator_name} (version ${regulator?.version_no})`,
      accreditor_label: `${accreditor?.accreditor_name} (version ${accreditor?.version_no})`,
      composition_rule: composition as unknown as Prisma.InputJsonObject,
    },
  };
}
