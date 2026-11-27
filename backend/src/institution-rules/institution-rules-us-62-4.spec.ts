// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md US-62.4 (Gherkin scenarios
// BP-BLUEPRINT-0498-AC-001, 0499-AC-001, 0500-AC-001) and its independent
// test. Written, not run (owner order 2026-11-10).
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import {
  ACCREDITOR_A,
  ACCREDITOR_B,
  buildRules,
  ctx,
  intent,
  REGULATOR,
  SCHOOL,
  TENANT,
  TVET_PROGRAMME,
  UNIVERSITY_PROGRAMME,
  USER,
} from './institution-rules.spec-fixture';
import {
  InstitutionRulesCapabilityGuard,
  INSTITUTION_RULES_CAPABILITY_KEY,
} from './institution-rules-capability.guard';
import { evaluateCertification } from './institution-rules-decision.helper';
import {
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';
import { selectedCertificationInputs } from './institution-rules-selection.helper';

function contextFor(
  request: Record<string, unknown>,
  capability?: string,
): ExecutionContext {
  const handler = () => undefined;
  if (capability)
    Reflect.defineMetadata(
      INSTITUTION_RULES_CAPABILITY_KEY,
      capability,
      handler,
    );
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('US-62.4 accreditor, regulator and programme rules are versioned', () => {
  it('Independent test: two accreditors, a non-Kenyan regulator and a programme outside the example duration keep their versions; no default applies', async () => {
    const rules = buildRules();
    const terms = (a: string, b: string) => [
      { term: a, label: a },
      { term: b, label: b },
    ];
    const vocabA = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_A, {
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: 0,
      accreditor_name: 'Accreditor A',
      source_document_ref: 'src/a',
      competencies: [{ code: 'A1', title: 'A one', status: 'active' }],
      result_terms: terms('meets', 'below'),
    });
    const vocabB = await rules.vocabulary.appendVersion(ctx, ACCREDITOR_B, {
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: 0,
      accreditor_name: 'Accreditor B',
      source_document_ref: 'src/b',
      competencies: [{ code: 'B1', title: 'B one', status: 'active' }],
      result_terms: terms('awarded', 'withheld'),
    });
    const regulator = await rules.regulator.appendVersion(ctx, REGULATOR, {
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: 0,
      regulator_name: 'Fixture regulator',
      jurisdiction_country: 'RW',
      effective_from: '2026-02-01',
      source_document_ref: 'src/regulator',
    });
    const rule = await rules.certification.appendVersion(ctx, TVET_PROGRAMME, {
      organization_id: SCHOOL,
      intent_id: intent(),
      base_version_no: 0,
      source_document_ref: 'src/rule',
      regulator_authority_version_id: regulator.id,
      accreditor_vocabulary_version_id: vocabB.id,
      composition_rule: {
        operator: 'all_of',
        components: [{ evidence: 'practical', satisfying_terms: ['awarded'] }],
        award_term: 'awarded',
        not_awarded_term: 'withheld',
      },
    });
    const curriculum = await rules.curriculum.appendVersion(
      ctx,
      UNIVERSITY_PROGRAMME,
      {
        organization_id: SCHOOL,
        intent_id: intent(),
        base_version_no: 0,
        source_document_ref: 'src/curriculum',
        duration: { value: '18', unit: 'months' },
        credit: {
          system: 'Fixture',
          total_required: '120',
          unit_label: 'credits',
        },
        grading: {
          scale_name: 'Fixture',
          bands: [
            {
              label: 'Pass band',
              minimum: '40',
              maximum: '100',
              passing: true,
            },
          ],
        },
        practical: { required: false },
        attachment: { required: true, minimum_weeks: 9 },
      },
    );

    expect(vocabA.result_terms.map((t) => t.term)).toEqual(['meets', 'below']);
    expect(vocabB.result_terms.map((t) => t.term)).toEqual([
      'awarded',
      'withheld',
    ]);
    expect(regulator.jurisdiction_country).toBe('RW');
    expect(curriculum.duration).toEqual({ value: '18', unit: 'months' });

    const inputs = await selectedCertificationInputs(
      rules.prisma,
      ctx,
      TVET_PROGRAMME,
      rule.id,
    );
    expect(inputs.vocabulary.id).toBe(vocabB.id);
    const decision = evaluateCertification({
      ...inputs,
      evidence: { practical: { term: 'awarded' } },
    });
    expect(decision).toMatchObject({
      outcome: 'awarded',
      result_term: 'awarded',
    });
    // Accreditor A's vocabulary was never consulted for B's programme rule.
    expect(() =>
      evaluateCertification({
        ...inputs,
        evidence: { practical: { term: 'meets' } },
      }),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'INSTITUTION.RULE.INVALID' }),
      }),
    );
  });

  it('every route is denied by default: no grant source is bound (OWNER-GRANT-001)', async () => {
    const guard = new InstitutionRulesCapabilityGuard(new Reflector());
    const request = { user: { sub: USER, tenant_id: TENANT } };
    await expect(
      guard.canActivate(contextFor(request, 'tvet.certification_rule.version')),
    ).rejects.toMatchObject({
      status: 403,
      response: expect.objectContaining({
        code: 'INSTITUTION.RULES_CAPABILITY.REQUIRED',
      }),
    });
  });

  it('a grant at a null or other leaf grants nothing; a leaf grant scopes the request', async () => {
    const grants = {
      grantsFor: async () => [
        {
          capability: 'tvet.certification_rule.version' as const,
          organization_id: null,
        },
        {
          capability: 'tvet.certification_rule.read' as const,
          organization_id: SCHOOL,
        },
      ],
    };
    const guard = new InstitutionRulesCapabilityGuard(new Reflector(), grants);
    const denied = { user: { sub: USER, tenant_id: TENANT } };
    await expect(
      guard.canActivate(contextFor(denied, 'tvet.certification_rule.version')),
    ).rejects.toMatchObject({ status: 403 });
    const allowed: Record<string, unknown> = {
      user: { sub: USER, tenant_id: TENANT },
    };
    await expect(
      guard.canActivate(contextFor(allowed, 'tvet.certification_rule.read')),
    ).resolves.toBe(true);
    expect(allowed.institutionRulesScope).toEqual({
      tenantId: TENANT,
      organizationIds: [SCHOOL],
    });
    expect(() =>
      rulesContextOf(
        { ...(allowed as object), user: { sub: USER, tenant_id: TENANT } },
        '33333333-3333-4333-8333-333333333333',
      ),
    ).toThrow(expect.objectContaining({ status: 404 }));
  });

  it('mutations require the Idempotency-Key header', () => {
    expect(() => requireIdempotencyKey({ headers: {} })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(
      requireIdempotencyKey({ headers: { 'idempotency-key': 'k-1' } }),
    ).toBe('k-1');
  });
});
