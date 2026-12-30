// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-008 (BP-BLUEPRINT-0500-001,
// BP-BLUEPRINT-0500-AC-001). Written, not run (owner order 2026-11-10).
import {
  buildRules,
  ctx,
  expectCode,
  intent,
  otherLeafCtx,
  SCHOOL,
  TENANT,
  UNIVERSITY_PROGRAMME,
} from './institution-rules.spec-fixture';
import type { InstitutionRulesCurriculumVersionDto } from './dto/institution-rules-curriculum.dto';
import { gradeFromCurriculumRule } from './institution-rules-decision.helper';
import type { CurriculumRule } from './institution-rules-shapes.helper';

/** A programme deliberately outside any illustrated duration or grade scale. */
const curriculum = (
  overrides: Partial<InstitutionRulesCurriculumVersionDto> = {},
): InstitutionRulesCurriculumVersionDto => ({
  organization_id: SCHOOL,
  intent_id: intent(),
  base_version_no: 0,
  source_document_ref: 'reviewed-source/programme-handbook/2026',
  duration: { value: '18', unit: 'months' },
  credit: {
    system: 'Fixture credit system',
    total_required: '95.5',
    unit_label: 'units',
  },
  grading: {
    scale_name: 'Fixture four-band scale',
    bands: [
      { label: 'D', minimum: '0', maximum: '44.99', passing: false },
      { label: 'C', minimum: '45', maximum: '59.99', passing: true },
      { label: 'B', minimum: '60', maximum: '74.99', passing: true },
      { label: 'A', minimum: '75', maximum: '100', passing: true },
    ],
  },
  practical: { required: true, minimum_hours: 310 },
  attachment: { required: false },
  ...overrides,
});

describe('FR-008 polytechnic curriculum rules are versioned per programme', () => {
  it('BP-BLUEPRINT-0500-AC-001: a programme outside the example is governed by its own version', async () => {
    const rules = buildRules();
    const v1 = await rules.curriculum.appendVersion(
      ctx,
      UNIVERSITY_PROGRAMME,
      curriculum(),
    );
    expect(v1.version_no).toBe(1);
    expect(v1.duration).toEqual({ value: '18', unit: 'months' });
    expect(v1.attachment).toEqual({ required: false, minimum_weeks: null });
    const grade = gradeFromCurriculumRule(
      { id: v1.id, rule: v1 as unknown as CurriculumRule },
      '46',
    );
    expect(grade).toMatchObject({
      label: 'C',
      passing: true,
      curriculum_rule_version_id: v1.id,
    });
  });

  it('answers 422 INSTITUTION.RULE.INCOMPLETE naming each missing element; nothing is defaulted', async () => {
    const rules = buildRules();
    const body = curriculum({
      duration: undefined,
      grading: { scale_name: 'Fixture' },
      practical: { required: true },
    });
    await expect(
      rules.curriculum.appendVersion(ctx, UNIVERSITY_PROGRAMME, body),
    ).rejects.toMatchObject({
      status: 422,
      response: expect.objectContaining({
        code: 'INSTITUTION.RULE.INCOMPLETE',
        details: {
          missing: ['duration', 'grading.bands', 'practical.minimum_hours'],
        },
      }),
    });
    expect(rules.tables.curriculum_rule_versions).toHaveLength(0);
  });

  it('a score outside the selected scale is refused, never mapped to a default scale', () => {
    const rule = {
      grading: {
        scale_name: 'Narrow',
        bands: [{ label: 'P', minimum: '50', maximum: '60', passing: true }],
      },
    } as unknown as CurriculumRule;
    expect(() => gradeFromCurriculumRule({ id: 'v', rule }, '70')).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'INSTITUTION.RULE.INVALID' }),
      }),
    );
    expect(() => gradeFromCurriculumRule(null, '55')).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'INSTITUTION.AUTHORITY.REQUIRED',
        }),
      }),
    );
  });

  it('refuses overlapping grade bands', async () => {
    const rules = buildRules();
    await expectCode(
      rules.curriculum.appendVersion(
        ctx,
        UNIVERSITY_PROGRAMME,
        curriculum({
          grading: {
            scale_name: 'Overlap',
            bands: [
              { label: 'X', minimum: '0', maximum: '50', passing: false },
              { label: 'Y', minimum: '50', maximum: '100', passing: true },
            ],
          },
        }),
      ),
      'INSTITUTION.RULE.INVALID',
      422,
    );
  });

  it('keeps history ordered, refuses a stale base with 409 and pages within 100', async () => {
    const rules = buildRules();
    await rules.curriculum.appendVersion(
      ctx,
      UNIVERSITY_PROGRAMME,
      curriculum(),
    );
    await rules.curriculum.appendVersion(
      ctx,
      UNIVERSITY_PROGRAMME,
      curriculum({
        base_version_no: 1,
        duration: { value: '30', unit: 'months' },
      }),
    );
    await expectCode(
      rules.curriculum.appendVersion(
        ctx,
        UNIVERSITY_PROGRAMME,
        curriculum({ base_version_no: 1 }),
      ),
      'INSTITUTION.RULE_VERSION.CONFLICT',
      409,
    );
    const page = await rules.curriculum.listForProgramme(
      ctx,
      UNIVERSITY_PROGRAMME,
      {
        organization_id: SCHOOL,
        limit: 1,
      },
    );
    expect(page.items.map((v) => v.version_no)).toEqual([2]);
    expect(page.next_cursor).toBe('2');
    const next = await rules.curriculum.listForProgramme(
      ctx,
      UNIVERSITY_PROGRAMME,
      {
        organization_id: SCHOOL,
        limit: 1,
        cursor: page.next_cursor ?? undefined,
      },
    );
    expect(next.items.map((v) => v.version_no)).toEqual([1]);
    expect(next.next_cursor).toBeNull();
  });

  it('predicates tenant and the leaf through department -> faculty; another leaf is 404', async () => {
    const rules = buildRules();
    await rules.curriculum.appendVersion(
      ctx,
      UNIVERSITY_PROGRAMME,
      curriculum(),
    );
    const programmeCheck = rules.calls.find(
      (c) => c.model === 'academic_programs',
    );
    expect(programmeCheck?.where).toMatchObject({
      tenant_id: TENANT,
      academic_departments: {
        tenant_id: TENANT,
        faculties: { tenant_id: TENANT, organization_id: SCHOOL },
      },
    });
    await expect(
      rules.curriculum.appendVersion(
        otherLeafCtx,
        UNIVERSITY_PROGRAMME,
        curriculum({ organization_id: otherLeafCtx.organizationId }),
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
