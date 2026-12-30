import type {
  Db,
  InstitutionRulesContext,
} from './institution-rules-scope.helper';
import {
  authorityRequired,
  SelectedCertificationRule,
  SelectedVocabulary,
} from './institution-rules-decision.helper';
import {
  assertCompositionRule,
  storedCompetencies,
  storedResultTerms,
} from './institution-rules-shapes.helper';

/**
 * Loads the EXACT selected versions a decision may use, tenant- and
 * leaf-predicated. A missing or foreign version id refuses with
 * 422 INSTITUTION.AUTHORITY.REQUIRED; nothing is looked up "by default"
 * (no latest-version, no first-row, no example fallback).
 */

export async function selectedVocabulary(
  db: Db,
  ctx: InstitutionRulesContext,
  vocabularyVersionId: string | null | undefined,
): Promise<SelectedVocabulary> {
  if (!vocabularyVersionId) {
    authorityRequired('Select the exact accreditor vocabulary version');
  }
  const row = await db.accreditor_vocabulary_versions.findFirst({
    where: {
      id: vocabularyVersionId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    select: { id: true, competencies: true, result_terms: true },
  });
  if (!row)
    authorityRequired('The selected vocabulary version is not available');
  return {
    id: row.id,
    competencies: storedCompetencies(row.competencies),
    result_terms: storedResultTerms(row.result_terms),
  };
}

export async function selectedRegulatorVersionId(
  db: Db,
  ctx: InstitutionRulesContext,
  regulatorVersionId: string | null | undefined,
): Promise<string> {
  if (!regulatorVersionId) {
    authorityRequired('Select the exact regulator authority version');
  }
  const row = await db.regulator_authority_versions.findFirst({
    where: {
      id: regulatorVersionId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    select: { id: true },
  });
  if (!row)
    authorityRequired(
      'The selected regulator authority version is not available',
    );
  return row.id;
}

/** The exact certification rule version of one programme, with its authorities. */
export async function selectedCertificationInputs(
  db: Db,
  ctx: InstitutionRulesContext,
  programmeId: string,
  certificationRuleVersionId: string | null | undefined,
): Promise<{
  rule: SelectedCertificationRule;
  vocabulary: SelectedVocabulary;
  regulatorAuthorityVersionId: string;
}> {
  if (!certificationRuleVersionId) {
    authorityRequired('Select the exact certification rule version');
  }
  const row = await db.certification_rule_versions.findFirst({
    where: {
      id: certificationRuleVersionId,
      programme_id: programmeId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
  });
  if (!row)
    authorityRequired(
      'The selected certification rule version is not available',
    );
  const vocabulary = await selectedVocabulary(
    db,
    ctx,
    row.accreditor_vocabulary_version_id,
  );
  const regulatorAuthorityVersionId = await selectedRegulatorVersionId(
    db,
    ctx,
    row.regulator_authority_version_id,
  );
  return {
    rule: {
      id: row.id,
      regulator_authority_version_id: row.regulator_authority_version_id,
      accreditor_vocabulary_version_id: row.accreditor_vocabulary_version_id,
      composition: assertCompositionRule(
        row.composition_rule,
        vocabulary.result_terms,
      ),
    },
    vocabulary,
    regulatorAuthorityVersionId,
  };
}
