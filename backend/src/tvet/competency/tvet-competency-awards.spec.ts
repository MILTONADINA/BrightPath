import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { TvetCompetencyAwardsService } from './tvet-competency-awards.service';
import { loadTvetAwardRule } from './tvet-competency-awards.helper';
import { loadTvetProgrammeProjection } from './tvet-competency-projection.helper';
import {
  SCHOOL,
  makeTvetPrisma,
  tvetActor,
  tvetRuleDefinition,
  uniqueViolation,
} from './tvet-competency-prisma-mock.spec-helper';

const caps = jest.requireActual(
  '../../common/capabilities/tvet-competency.capabilities',
);
const dto = (over: Record<string, unknown> = {}) =>
  ({
    organization_id: 'org1',
    intent_id: 'i1',
    program_id: 'p1',
    decision: 'award',
    reason: 'meets rule',
    rule_version_id: 'r1',
    base_decision_id: null,
    ...over,
  }) as never;

/** One referenced unit (u1) with a competent attempt assessed by `asr`. */
function setup(over: { values?: [string, string] } = {}) {
  const [theory, practical] = over.values ?? ['C', 'C'];
  const prisma = makeTvetPrisma();
  prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
  prisma.staff.findFirst.mockResolvedValue({ id: 'staff1' });
  prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
  prisma.programs.findFirst.mockResolvedValue({ id: 'p1' });
  prisma.competency_award_decisions.findFirst.mockResolvedValue(null);
  prisma.competency_rule_versions.findFirst.mockResolvedValue({
    id: 'r1',
    version_no: 1,
    definition: tvetRuleDefinition(),
  });
  prisma.programme_unit_references.findMany.mockResolvedValue([
    { unit_version_id: 'uv1', unit_key: 'u1' },
  ]);
  prisma.competency_unit_versions.findMany.mockResolvedValue([
    { id: 'uv1', rule_version_id: 'r1' },
  ]);
  prisma.competency_attempts.findMany.mockResolvedValue([
    { id: 'a1', unit_version_id: 'uv1' },
  ]);
  const o = (id: string, key: string, value: string) => ({
    id,
    attempt_id: 'a1',
    component_key: key,
    value,
    assessor_staff_id: 'asr',
    rule_version_id: 'r1',
  });
  prisma.competency_component_outcomes.findMany.mockResolvedValue([
    o('o1', 'theory', theory),
    o('o2', 'practical', practical),
  ]);
  prisma.competency_outcome_invalidations.findMany.mockResolvedValue([]);
  prisma.competency_award_decisions.create.mockImplementation(
    ({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'd1', ...data }),
  );
  prisma.audit_logs.create.mockResolvedValue({});
  return { prisma, svc: new TvetCompetencyAwardsService(prisma) };
}

describe('TvetCompetencyAwardsService.decide', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());
  const decide = (svc: TvetCompetencyAwardsService, d = dto()) =>
    svc.decide('t1', 'st1', d, tvetActor());

  it('awards an eligible learner, binding the evidence set and school', async () => {
    const { prisma, svc } = setup();
    const out = await decide(svc);
    expect(
      prisma.competency_award_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      student_id: 'st1',
      program_id: 'p1',
      decision: 'award',
      decided_by: 'staff1',
      supersedes: null,
      evidence_set: ['o1', 'o2'],
    });
    expect(prisma.programs.findFirst.mock.calls[0][0].where).toEqual({
      id: 'p1',
      tenant_id: 't1',
      organization_id: 'org1',
    });
    expect(out).not.toHaveProperty('request_digest');
  });

  it('refuses to award a learner who is not yet competent', async () => {
    const { prisma, svc } = setup({ values: ['C', 'NYC'] });
    await expect(decide(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_AWARD_DECISION_FORBIDDEN,
    });
    expect(prisma.competency_award_decisions.create).not.toHaveBeenCalled();
  });

  it('refuses when no programme award rule is in force', async () => {
    const { prisma, svc } = setup();
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      definition: tvetRuleDefinition({ awardRule: null }),
    });
    await expect(decide(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_AWARD_NO_RULE,
    });
    expect(prisma.programme_unit_references.findMany).not.toHaveBeenCalled();
  });

  it('refuses when no rule row exists at all', async () => {
    const { prisma, svc } = setup();
    prisma.competency_rule_versions.findFirst.mockResolvedValue(null);
    await expect(decide(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_AWARD_NO_RULE,
    });
  });

  it('refuses a stale rule version and a stale base decision', async () => {
    const { prisma, svc } = setup();
    await expect(
      decide(svc, dto({ rule_version_id: 'old' })),
    ).rejects.toMatchObject({ code: ErrorCode.COMPETENCY_RULE_VERSION_STALE });
    prisma.competency_award_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'd0' });
    await expect(decide(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_DECISION_STALE_BASE,
    });
  });

  it('supersedes the latest decision when the base names it', async () => {
    const { prisma, svc } = setup();
    prisma.competency_award_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'd0' });
    await decide(svc, dto({ decision: 'withdraw', base_decision_id: 'd0' }));
    expect(
      prisma.competency_award_decisions.create.mock.calls[0][0].data.supersedes,
    ).toBe('d0');
  });

  it('is not-found for a programme of another school', async () => {
    const { prisma, svc } = setup();
    prisma.programs.findFirst.mockResolvedValue(null);
    await expect(decide(svc)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('replays an identical intent and refuses a different request', async () => {
    const { prisma, svc } = setup();
    await decide(svc);
    const digest =
      prisma.competency_award_decisions.create.mock.calls[0][0].data
        .request_digest;
    prisma.competency_award_decisions.create.mockClear();
    prisma.competency_award_decisions.findFirst.mockResolvedValue({
      id: 'd1',
      request_digest: digest,
    });
    await expect(decide(svc)).resolves.toEqual({ id: 'd1' });
    expect(prisma.competency_award_decisions.create).not.toHaveBeenCalled();
    prisma.competency_award_decisions.findFirst.mockResolvedValue({
      id: 'd1',
      request_digest: 'other',
    });
    await expect(decide(svc)).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a unique violation to a conflict and rethrows other errors', async () => {
    const { prisma, svc } = setup();
    prisma.competency_award_decisions.create.mockRejectedValue(
      uniqueViolation(),
    );
    await expect(decide(svc)).rejects.toBeInstanceOf(ConflictException);
    const boom = new Error('db');
    prisma.competency_award_decisions.create.mockRejectedValue(boom);
    await expect(decide(svc)).rejects.toBe(boom);
  });
});

describe('loadTvetAwardRule', () => {
  it('returns null when the newest approved rule has no award rule', async () => {
    const prisma = makeTvetPrisma();
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      definition: tvetRuleDefinition({ awardRule: null }),
    });
    await expect(loadTvetAwardRule(prisma, SCHOOL, 'p1')).resolves.toBeNull();
    expect(
      prisma.competency_rule_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      program_id: 'p1',
      approved_at: { not: null },
    });
  });
});

describe('loadTvetProgrammeProjection', () => {
  it('derives rows per referenced unit with school-scoped queries', async () => {
    const { prisma } = setup();
    const out = await loadTvetProgrammeProjection(prisma, SCHOOL, 'st1', 'p1');
    expect(out.assessorIds).toEqual(['asr']);
    expect(out.rows).toHaveLength(1);
    expect(out.rows[0]).toMatchObject({ unitKey: 'u1', unitVersionId: 'uv1' });
    expect(out.rows[0].derivation.state).toBe('assessed');
    expect(
      prisma.competency_attempts.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      student_id: 'st1',
    });
  });

  it('treats invalidated outcomes as invalid evidence', async () => {
    const { prisma } = setup();
    prisma.competency_outcome_invalidations.findMany.mockResolvedValue([
      { outcome_id: 'o2' },
    ]);
    const out = await loadTvetProgrammeProjection(prisma, SCHOOL, 'st1', 'p1');
    expect(out.rows[0].derivation.state).not.toBe('assessed');
  });

  it('marks a unit with no attempt as unassessed', async () => {
    const { prisma } = setup();
    prisma.competency_attempts.findMany.mockResolvedValue([]);
    prisma.competency_component_outcomes.findMany.mockResolvedValue([]);
    const out = await loadTvetProgrammeProjection(prisma, SCHOOL, 'st1', 'p1');
    expect(out.rows[0].derivation.state).toBe('unassessed');
  });

  it('refuses an oversized programme, an oversized evidence set and a missing unit', async () => {
    const { prisma } = setup();
    prisma.programme_unit_references.findMany.mockResolvedValue(
      Array.from({ length: 501 }, (_, i) => ({
        unit_version_id: `u${i}`,
        unit_key: `k${i}`,
      })),
    );
    await expect(
      loadTvetProgrammeProjection(prisma, SCHOOL, 'st1', 'p1'),
    ).rejects.toBeInstanceOf(ConflictException);

    const big = setup();
    big.prisma.competency_component_outcomes.findMany.mockResolvedValue(
      new Array(10001).fill({ id: 'x', attempt_id: 'a1' }),
    );
    await expect(
      loadTvetProgrammeProjection(big.prisma, SCHOOL, 'st1', 'p1'),
    ).rejects.toBeInstanceOf(ConflictException);

    const gone = setup();
    gone.prisma.competency_unit_versions.findMany.mockResolvedValue([]);
    await expect(
      loadTvetProgrammeProjection(gone.prisma, SCHOOL, 'st1', 'p1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('awaits a second assessor when the rule requires one', async () => {
    const { prisma } = setup();
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      definition: tvetRuleDefinition({
        assessorAuthority: {
          requireQualification: false,
          requireIndependence: false,
          requireSecondAssessor: true,
        },
      }),
    });
    const out = await loadTvetProgrammeProjection(prisma, SCHOOL, 'st1', 'p1');
    expect(out.rows[0].derivation.state).toBe('pending');
  });
});
