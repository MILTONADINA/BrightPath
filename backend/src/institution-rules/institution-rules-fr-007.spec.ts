// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-007 (BP-BLUEPRINT-0499-001,
// BP-BLUEPRINT-0499-AC-001). Written, not run (owner order 2026-11-10).
import {
  ACCREDITOR_A,
  buildRules,
  ctx,
  expectCode,
  intent,
  otherLeafCtx,
  REGULATOR,
  SCHOOL,
  TVET_PROGRAMME,
} from './institution-rules.spec-fixture';
import type { InstitutionRulesCertificationVersionDto } from './dto/institution-rules-tvet.dto';
import { evaluateCertification } from './institution-rules-decision.helper';
import {
  selectedCertificationInputs,
  selectedRegulatorVersionId,
} from './institution-rules-selection.helper';

async function seedAuthorities(rules: ReturnType<typeof buildRules>) {
  const regulator = await rules.regulator.appendVersion(ctx, REGULATOR, {
    organization_id: SCHOOL,
    intent_id: intent(),
    base_version_no: 0,
    regulator_name: 'Fixture regulator (non-Kenyan)',
    jurisdiction_country: 'GH',
    effective_from: '2026-01-01',
    source_document_ref: 'reviewed-source/regulator/2026',
  });
  const vocabulary = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, {
    organization_id: SCHOOL,
    intent_id: intent(),
    base_version_no: 0,
    accreditor_name: 'Fixture accreditor',
    source_document_ref: 'reviewed-source/accreditor/2026',
    competencies: [{ code: 'U1', title: 'Unit one', status: 'active' }],
    result_terms: [
      { term: 'met', label: 'Met' },
      { term: 'unmet', label: 'Not met' },
      { term: 'certified', label: 'Certified' },
      { term: 'not_certified', label: 'Not certified' },
    ],
  });
  return { regulator, vocabulary };
}

const ruleBody = (
  regulatorId: string | undefined,
  vocabularyId: string | undefined,
  overrides: Partial<InstitutionRulesCertificationVersionDto> = {},
): InstitutionRulesCertificationVersionDto => ({
  organization_id: SCHOOL,
  intent_id: intent(),
  base_version_no: 0,
  source_document_ref: 'reviewed-source/programme-rule/2026',
  regulator_authority_version_id: regulatorId,
  accreditor_vocabulary_version_id: vocabularyId,
  // A composition different from "theory AND practical both competent":
  // practical alone by score, theory by term, any one suffices.
  composition_rule: {
    operator: 'any_of',
    components: [
      { evidence: 'practical', minimum_score: '62.5', maximum_score: '100' },
      { evidence: 'theory', satisfying_terms: ['met'] },
    ],
    award_term: 'certified',
    not_awarded_term: 'not_certified',
  },
  ...overrides,
});

describe('FR-007 certification binds the exact regulator and programme authority', () => {
  it('BP-BLUEPRINT-0499-AC-001: a non-Kenyan regulator and a different composition are used exactly', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    const rule = await rules.certification.appendVersion(
      ctx,
      TVET_PROGRAMME,
      ruleBody(regulator.id, vocabulary.id),
    );
    expect(rule.regulator_authority_version_id).toBe(regulator.id);
    expect(rule.accreditor_vocabulary_version_id).toBe(vocabulary.id);

    const inputs = await selectedCertificationInputs(
      rules.prisma,
      ctx,
      TVET_PROGRAMME,
      rule.id,
    );
    const decision = evaluateCertification({
      ...inputs,
      evidence: { practical: { score: '70' }, theory: { term: 'unmet' } },
    });
    expect(decision).toMatchObject({
      outcome: 'awarded',
      result_term: 'certified',
      certification_rule_version_id: rule.id,
      regulator_authority_version_id: regulator.id,
    });
    // Under the old hard-coded "both competent" rule this would NOT be awarded.
    expect(JSON.stringify(decision)).not.toMatch(/NITA|competent/i);
  });

  it('answers 422 INSTITUTION.AUTHORITY.REQUIRED when no authority version is selected', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    await expectCode(
      rules.certification.appendVersion(
        ctx,
        TVET_PROGRAMME,
        ruleBody(undefined, vocabulary.id),
      ),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
    await expectCode(
      rules.certification.appendVersion(
        ctx,
        TVET_PROGRAMME,
        ruleBody(regulator.id, undefined),
      ),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
    expect(rules.tables.certification_rule_versions).toHaveLength(0);
  });

  it('never takes a composition from code: an absent composition is 422', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    await expectCode(
      rules.certification.appendVersion(
        ctx,
        TVET_PROGRAMME,
        ruleBody(regulator.id, vocabulary.id, { composition_rule: undefined }),
      ),
      'INSTITUTION.RULE.INCOMPLETE',
      422,
    );
  });

  it('refuses a composition that uses terms outside the bound vocabulary', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    await expectCode(
      rules.certification.appendVersion(
        ctx,
        TVET_PROGRAMME,
        ruleBody(regulator.id, vocabulary.id, {
          composition_rule: {
            operator: 'all_of',
            components: [
              { evidence: 'theory', satisfying_terms: ['competent'] },
            ],
            award_term: 'competent',
            not_awarded_term: 'not_yet_competent',
          },
        }),
      ),
      'INSTITUTION.RULE.INVALID',
      422,
    );
  });

  it('a programme or authority version of another leaf is never usable', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    await expect(
      rules.certification.appendVersion(
        otherLeafCtx,
        TVET_PROGRAMME,
        ruleBody(regulator.id, vocabulary.id, {
          organization_id: otherLeafCtx.organizationId,
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });
    await expectCode(
      selectedRegulatorVersionId(rules.prisma, otherLeafCtx, regulator.id),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
  });

  it('missing evidence yields evidence_missing with no result term', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    const rule = await rules.certification.appendVersion(
      ctx,
      TVET_PROGRAMME,
      ruleBody(regulator.id, vocabulary.id, {
        composition_rule: {
          operator: 'all_of',
          components: [
            { evidence: 'theory', satisfying_terms: ['met'] },
            { evidence: 'practical', satisfying_terms: ['met'] },
          ],
          award_term: 'certified',
          not_awarded_term: 'not_certified',
        },
      }),
    );
    const inputs = await selectedCertificationInputs(
      rules.prisma,
      ctx,
      TVET_PROGRAMME,
      rule.id,
    );
    const decision = evaluateCertification({
      ...inputs,
      evidence: { theory: { term: 'met' } },
    });
    expect(decision.outcome).toBe('evidence_missing');
    expect(decision.result_term).toBeNull();
    expect(decision.missing_evidence).toEqual(['practical']);
  });

  it('the decision helper refuses without the selected rule or with a mismatched regulator', async () => {
    const rules = buildRules();
    const { regulator, vocabulary } = await seedAuthorities(rules);
    const rule = await rules.certification.appendVersion(
      ctx,
      TVET_PROGRAMME,
      ruleBody(regulator.id, vocabulary.id),
    );
    const inputs = await selectedCertificationInputs(
      rules.prisma,
      ctx,
      TVET_PROGRAMME,
      rule.id,
    );
    expect(() =>
      evaluateCertification({ ...inputs, rule: null, evidence: {} }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.AUTHORITY.REQUIRED',
        }),
      }),
    );
    expect(() =>
      evaluateCertification({
        ...inputs,
        regulatorAuthorityVersionId: 'other-regulator-version',
        evidence: {},
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.AUTHORITY.REQUIRED',
        }),
      }),
    );
    await expectCode(
      selectedCertificationInputs(rules.prisma, ctx, TVET_PROGRAMME, undefined),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
  });
});
