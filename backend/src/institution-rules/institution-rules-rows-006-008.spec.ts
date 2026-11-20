// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-006, FR-007, FR-008.
import {
  ACCREDITOR_A,
  ACCREDITOR_B,
  REGULATOR,
  TVET_PROGRAMME,
  UNIVERSITY_PROGRAMME,
  buildRules,
  ctx,
  expectCode,
  intent,
  SCHOOL,
} from './institution-rules.spec-fixture';
import {
  evaluateCertification,
  gradeFromCurriculumRule,
} from './institution-rules-decision.helper';
import { selectedCertificationInputs } from './institution-rules-selection.helper';
import type { CurriculumRule } from './institution-rules-shapes.helper';

const vocabBody = (name: string, code: string, terms: string[]) => ({
  organization_id: SCHOOL,
  intent_id: intent(),
  base_version_no: 0,
  source_document_ref: `reviewed-source/${name}/2026`,
  accreditor_name: name,
  competencies: [{ code, title: `Unit ${code}`, status: 'active' as const }],
  result_terms: terms.map((t) => ({ term: t, label: t })),
});

describe('feature 62 rows FR-006 FR-007 FR-008', () => {
  it('BP-BLUEPRINT-0498-001 FR-006: two accreditor versions stay exact and a missing evidence component yields evidence_missing, never a pass label', async () => {
    const rules = buildRules();
    const a = await rules.vocabulary.appendVersion(
      ctx,
      ACCREDITOR_A,
      vocabBody('a', 'A-1', ['met', 'unmet', 'cert', 'notcert']),
    );
    const b = await rules.vocabulary.appendVersion(
      ctx,
      ACCREDITOR_B,
      vocabBody('b', 'B-1', ['solid', 'weak']),
    );
    expect(a.competencies.map((c) => c.code)).toEqual(['A-1']);
    expect(b.competencies.map((c) => c.code)).toEqual(['B-1']);
    expect(b.result_terms.map((t) => t.term)).toEqual(['solid', 'weak']);
    // A second version on accreditor A does not touch B's recorded version.
    const a2 = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, {
      ...vocabBody('a', 'A-2', ['met', 'unmet']),
      base_version_no: 1,
    });
    expect(a2.version_no).toBe(2);
    const pageB = await rules.vocabulary.listForAccreditor(ctx, ACCREDITOR_B, {
      organization_id: SCHOOL,
    });
    expect(pageB.items.map((v) => v.version_no)).toEqual([1]);

    const decision = evaluateCertification({
      rule: {
        id: 'r1',
        accreditor_vocabulary_version_id: a.id,
        regulator_authority_version_id: 'reg1',
        composition: {
          operator: 'all_of',
          components: [
            { evidence: 'theory', satisfying_terms: ['met'] },
            { evidence: 'practical', satisfying_terms: ['met'] },
          ],
          award_term: 'cert',
          not_awarded_term: 'notcert',
        },
      } as never,
      vocabulary: { id: a.id, result_terms: a.result_terms } as never,
      regulatorAuthorityVersionId: 'reg1',
      evidence: { theory: { term: 'met' } },
    });
    expect(decision).toMatchObject({
      outcome: 'evidence_missing',
      result_term: null,
      missing_evidence: ['practical'],
    });
  });

  it('BP-BLUEPRINT-0499-001 FR-007: certification refuses without a selected regulator and the composition rule is versioned, not hard-coded', async () => {
    const rules = buildRules();
    const regulator = await rules.regulator.appendVersion(ctx, REGULATOR, {
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: 0,
      regulator_name: 'Fixture regulator',
      jurisdiction_country: 'GH',
      effective_from: '2026-01-01',
      source_document_ref: 'reviewed-source/regulator/row',
    });
    const vocab = await rules.vocabulary.appendVersion(
      ctx,
      ACCREDITOR_A,
      vocabBody('a', 'A-1', ['met', 'unmet', 'cert', 'notcert']),
    );
    const body = (comp: 'all_of' | 'any_of', regId: string | undefined) => ({
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: comp === 'all_of' ? 0 : 1,
      source_document_ref: 'reviewed-source/rule/row',
      regulator_authority_version_id: regId,
      accreditor_vocabulary_version_id: vocab.id,
      composition_rule: {
        operator: comp,
        components: [
          { evidence: 'theory' as const, satisfying_terms: ['met'] },
          { evidence: 'practical' as const, satisfying_terms: ['met'] },
        ],
        award_term: 'cert',
        not_awarded_term: 'notcert',
      },
    });
    await expectCode(
      rules.certification.appendVersion(
        ctx,
        TVET_PROGRAMME,
        body('all_of', undefined),
      ),
      'INSTITUTION.AUTHORITY.REQUIRED',
      422,
    );
    const strict = await rules.certification.appendVersion(
      ctx,
      TVET_PROGRAMME,
      body('all_of', regulator.id),
    );
    const loose = await rules.certification.appendVersion(
      ctx,
      TVET_PROGRAMME,
      body('any_of', regulator.id),
    );
    const evidence = { theory: { term: 'met' }, practical: { term: 'unmet' } };
    const decide = async (id: string) =>
      evaluateCertification({
        ...(await selectedCertificationInputs(
          rules.prisma,
          ctx,
          TVET_PROGRAMME,
          id,
        )),
        evidence,
      });
    // The same evidence yields different outcomes under two versioned rules.
    await expect(decide(strict.id)).resolves.toMatchObject({
      outcome: 'not_awarded',
      result_term: 'notcert',
    });
    await expect(decide(loose.id)).resolves.toMatchObject({
      outcome: 'awarded',
      result_term: 'cert',
    });
  });

  it('BP-BLUEPRINT-0500-001 FR-008: an out-of-example programme is graded by its own versioned scale and an unbanded score or missing rule is refused', async () => {
    const rules = buildRules();
    const v1 = await rules.curriculum.appendVersion(ctx, UNIVERSITY_PROGRAMME, {
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: 0,
      source_document_ref: 'reviewed-source/handbook/row',
      duration: { value: '7', unit: 'weeks' },
      credit: {
        system: 'Row credits',
        total_required: '13',
        unit_label: 'units',
      },
      grading: {
        scale_name: 'Row scale',
        bands: [
          { label: 'F', minimum: '0', maximum: '39', passing: false },
          { label: 'P', minimum: '40', maximum: '100', passing: true },
        ],
      },
      practical: { required: false },
      attachment: { required: false },
    } as never);
    expect(v1.duration).toEqual({ value: '7', unit: 'weeks' });
    const rule = { id: v1.id, rule: v1 as unknown as CurriculumRule };
    expect(gradeFromCurriculumRule(rule, '39')).toMatchObject({
      label: 'F',
      passing: false,
    });
    expect(gradeFromCurriculumRule(rule, '40')).toMatchObject({
      label: 'P',
      passing: true,
      curriculum_rule_version_id: v1.id,
    });
    expect(() => gradeFromCurriculumRule(rule, '101')).toThrow();
    expect(() => gradeFromCurriculumRule(null, '50')).toThrow();
  });
});
