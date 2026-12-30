// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-006 (BP-BLUEPRINT-0498-001,
// BP-BLUEPRINT-0498-AC-001). Written, not run (owner order 2026-11-10).
import {
  ACCREDITOR_A,
  ACCREDITOR_B,
  buildRules,
  ctx,
  expectCode,
  intent,
  otherLeafCtx,
  SCHOOL,
  TENANT,
} from './institution-rules.spec-fixture';
import type { InstitutionRulesVocabularyVersionDto } from './dto/institution-rules-tvet.dto';
import {
  assertCompetencyUsableForNewAssessment,
  competencyInRecordedVersion,
} from './institution-rules-decision.helper';
import {
  storedCompetencies,
  storedResultTerms,
} from './institution-rules-shapes.helper';

const vocab = (
  overrides: Partial<InstitutionRulesVocabularyVersionDto> = {},
): InstitutionRulesVocabularyVersionDto => ({
  organization_id: SCHOOL,
  intent_id: intent(),
  base_version_no: 0,
  source_document_ref: 'reviewed-source/accreditor-a/2026-01',
  accreditor_name: 'Accreditor A',
  competencies: [
    { code: 'A-WELD-01', title: 'Arc welding', status: 'active' },
    { code: 'A-WELD-02', title: 'Gas welding', status: 'active' },
  ],
  result_terms: [
    { term: 'achieved', label: 'Achieved' },
    { term: 'not_achieved', label: 'Not achieved' },
  ],
  ...overrides,
});

describe('FR-006 competency vocabularies are versioned per accreditor', () => {
  it('BP-BLUEPRINT-0498-AC-001: two accreditors keep their exact, different vocabularies', async () => {
    const rules = buildRules();
    const a = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, vocab());
    const b = await rules.vocabulary.appendVersion(
      ctx,
      ACCREDITOR_B,
      vocab({
        accreditor_name: 'Accreditor B',
        competencies: [{ code: 'B-ELEC-7', title: 'Wiring', status: 'active' }],
        result_terms: [
          { term: 'proficient', label: 'Proficient' },
          { term: 'developing', label: 'Developing' },
        ],
      }),
    );
    expect(a.version_no).toBe(1);
    expect(b.version_no).toBe(1);
    expect(a.result_terms.map((t) => t.term)).toEqual([
      'achieved',
      'not_achieved',
    ]);
    expect(b.result_terms.map((t) => t.term)).toEqual([
      'proficient',
      'developing',
    ]);
    // No universal label was introduced into either vocabulary.
    for (const v of [a, b]) {
      expect(v.result_terms.map((t) => t.term)).not.toContain('competent');
      expect(v.result_terms.map((t) => t.term)).not.toContain('pass');
    }
    const pageA = await rules.vocabulary.listForAccreditor(ctx, ACCREDITOR_A, {
      organization_id: SCHOOL,
    });
    expect(pageA.items).toHaveLength(1);
    expect(pageA.items[0].accreditor_id).toBe(ACCREDITOR_A);
  });

  it('appends ordered versions and refuses a stale base version with 409', async () => {
    const rules = buildRules();
    await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, vocab());
    const v2 = await rules.vocabulary.appendVersion(
      ctx,
      ACCREDITOR_A,
      vocab({ base_version_no: 1 }),
    );
    expect(v2.version_no).toBe(2);
    expect(v2.supersedes_id).not.toBeNull();
    await expectCode(
      rules.vocabulary.appendVersion(
        ctx,
        ACCREDITOR_A,
        vocab({ base_version_no: 1 }),
      ),
      'INSTITUTION.RULE_VERSION.CONFLICT',
      409,
    );
    // The failed append left no row and no audit behind.
    expect(rules.tables.accreditor_vocabulary_versions).toHaveLength(2);
    expect(rules.tables.audit_logs).toHaveLength(2);
  });

  it('replays the same intent and refuses the same intent with a different body', async () => {
    const rules = buildRules();
    const body = vocab();
    const first = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, body);
    const again = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, body);
    expect(again.id).toBe(first.id);
    expect(again.replayed).toBe(true);
    await expectCode(
      rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, {
        ...body,
        accreditor_name: 'Changed',
      }),
      'INSTITUTION.RULE_INTENT.CONFLICT',
      409,
    );
  });

  it('a retired competency stays on old assessments but cannot be used for new ones', async () => {
    const rules = buildRules();
    const v1 = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, vocab());
    const v2 = await rules.vocabulary.appendVersion(
      ctx,
      ACCREDITOR_A,
      vocab({
        base_version_no: 1,
        competencies: [
          { code: 'A-WELD-01', title: 'Arc welding', status: 'retired' },
          { code: 'A-WELD-02', title: 'Gas welding', status: 'active' },
        ],
      }),
    );
    const recorded = {
      id: v1.id,
      competencies: storedCompetencies(v1.competencies),
      result_terms: storedResultTerms(v1.result_terms),
    };
    const latest = {
      id: v2.id,
      competencies: storedCompetencies(v2.competencies),
      result_terms: storedResultTerms(v2.result_terms),
    };
    expect(competencyInRecordedVersion(recorded, 'A-WELD-01')?.status).toBe(
      'active',
    );
    expect(() =>
      assertCompetencyUsableForNewAssessment(latest, 'A-WELD-01'),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.COMPETENCY.RETIRED',
        }),
      }),
    );
    expect(
      assertCompetencyUsableForNewAssessment(latest, 'A-WELD-02').code,
    ).toBe('A-WELD-02');
  });

  it('predicates tenant and leaf on every query; another leaf sees 404', async () => {
    const rules = buildRules();
    await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, vocab());
    for (const call of rules.calls) {
      expect(call.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    await expect(
      rules.vocabulary.listForAccreditor(otherLeafCtx, ACCREDITOR_A, {
        organization_id: otherLeafCtx.organizationId,
      }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('refuses duplicate competency codes or result terms in one version', async () => {
    const rules = buildRules();
    await expectCode(
      rules.vocabulary.appendVersion(
        ctx,
        ACCREDITOR_A,
        vocab({
          result_terms: [
            { term: 'achieved', label: 'Achieved' },
            { term: 'achieved', label: 'Again' },
          ],
        }),
      ),
      'INSTITUTION.RULE.INVALID',
      422,
    );
  });
});
