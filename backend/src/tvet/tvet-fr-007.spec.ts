// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
// Spec: features/feature-62-institution-model.md FR-007 (BP-BLUEPRINT-0499-001)
// TVET leftover: the competency progress summary and per-unit status count a
// certification ONLY from a decision recorded under an exact certification
// rule version; overall_result = 'competent' is never a claim.
// Written, not run (owner order 2026-11-10).
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import * as rules62 from '../institution-rules/institution-rules.spec-fixture';
import { unitCertificationClaim } from './tvet-certification-claim.helper';
import { TvetCertificationDecisionService } from './tvet-certification-decision.service';
import { queryCompetencyProgressCounts } from './tvet-assessments.helpers';

const RULE = '88888888-8888-4888-8888-888888888888';
const ASSESSMENT = '77777777-7777-4777-8777-777777777777';

describe('FR-007 TVET certification claims come only from the bound rule decision', () => {
  it('a legacy competent label without a bound rule version is uncertified', () => {
    expect(
      unitCertificationClaim({
        certification_rule_version_id: null,
        certification_organization_id: null,
        certification_outcome: null,
      }),
    ).toEqual({ status: 'uncertified', certification: null });
  });

  it('an outcome without its leaf, or an unknown outcome, is never a claim', () => {
    expect(
      unitCertificationClaim({
        certification_rule_version_id: RULE,
        certification_organization_id: null,
        certification_outcome: 'awarded',
      }).status,
    ).toBe('uncertified');
    expect(
      unitCertificationClaim({
        certification_rule_version_id: RULE,
        certification_organization_id: rules62.SCHOOL,
        certification_outcome: 'competent',
      }).status,
    ).toBe('uncertified');
  });

  it('awarded and not_awarded decisions of a bound rule map to the progress buckets', () => {
    const bound = {
      certification_rule_version_id: RULE,
      certification_organization_id: rules62.SCHOOL,
    };
    expect(
      unitCertificationClaim({
        ...bound,
        certification_outcome: 'awarded',
        certification_result_term: 'certified',
      }),
    ).toEqual({
      status: 'competent',
      certification: {
        certification_rule_version_id: RULE,
        outcome: 'awarded',
        result_term: 'certified',
      },
    });
    expect(
      unitCertificationClaim({
        ...bound,
        certification_outcome: 'not_awarded',
        certification_result_term: 'not_certified',
      }).status,
    ).toBe('not_yet_competent');
  });

  it('the summary SQL predicates tenant and leaf on the bound rule and never reads overall_result', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ awarded: 2, not_awarded: 1, assessed: 5 }]);
    const count = jest.fn().mockResolvedValue(9);
    const counts = await queryCompetencyProgressCounts(
      {
        competency_units: { count },
        $queryRaw: queryRaw,
      } as unknown as PrismaService,
      rules62.TENANT,
      ASSESSMENT,
    );
    expect(counts).toEqual({
      totalUnits: 9,
      competentUnits: 2,
      notYetCompetent: 1,
      uncertifiedUnits: 2,
      notAssessed: 4,
    });
    expect(count).toHaveBeenCalledWith({
      where: { tenant_id: rules62.TENANT },
    });
    const sql = queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(sql.sql).not.toMatch(/overall_result/);
    expect(sql.sql).toMatch(/LEFT JOIN certification_rule_versions crv/);
    expect(sql.sql).toMatch(
      /crv\.organization_id = ca\.certification_organization_id/,
    );
    expect(sql.sql).toMatch(/crv\.programme_id = cu\.program_id/);
    expect(sql.values).toEqual(
      expect.arrayContaining([rules62.TENANT, ASSESSMENT]),
    );
  });

  it('a decision is looked up only inside the caller tenant AND leaf, and a reused intent is 409', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: ASSESSMENT,
      theory_result: 'met',
      practical_result: null,
      certification_rule_version_id: null,
      certification_organization_id: null,
      certification_outcome: null,
      certification_result_term: null,
      certification_missing_evidence: null,
      certification_decided_at: null,
      certification_intent_id: null,
      competency_units: { program_id: rules62.TVET_PROGRAMME },
    });
    const prisma = {
      competency_assessments: { findFirst },
      $transaction: jest
        .fn()
        .mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'spec',
          }),
        ),
    };
    const service = new TvetCertificationDecisionService(
      prisma as unknown as PrismaService,
    );
    await rules62.expectCode(
      service.record(rules62.ctx, ASSESSMENT, {
        organization_id: rules62.SCHOOL,
        intent_id: rules62.intent(),
        certification_rule_version_id: RULE,
      }),
      'INSTITUTION.RULE_INTENT.CONFLICT',
      409,
    );
    expect(findFirst.mock.calls[0][0].where).toEqual({
      id: ASSESSMENT,
      tenant_id: rules62.TENANT,
      competency_units: {
        tenant_id: rules62.TENANT,
        programs: {
          tenant_id: rules62.TENANT,
          organization_id: rules62.SCHOOL,
        },
      },
    });
  });
});
