import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyAwardDecisionDto,
  TvetCompetencyCreateProgrammeReferenceDto,
} from '../dto/tvet-competency-versions.dto';
import { TvetCompetencyAwardsService } from './tvet-competency-awards.service';
import { tvetCompetencyRequestDigest } from './tvet-competency-intent';
import {
  TVET_RULE_ROW,
  makeTvetCompetencyPrisma,
  tvetGrantedActor as actor,
  tvetUniqueViolation,
  type TvetCompetencyPrismaMock,
} from './tvet-competency-prisma.spec-helper';
import { TvetCompetencyProgrammeReferencesService } from './tvet-competency-programme-references.service';
import { loadTvetProgrammeProjection } from './tvet-competency-projection.helper';

jest.mock('../../common/capabilities/tvet-competency.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/tvet-competency.capabilities',
  );
  const { TVET_TEST_GRANTS } = jest.requireActual(
    './tvet-competency-prisma.spec-helper',
  );
  return {
    ...actual,
    assertTvetCompetencyCapability: (op: string, roles: string[]) =>
      actual.assertTvetCompetencyCapability(op, roles, TVET_TEST_GRANTS),
  };
});

const denied = { ...actor, roles: ['teacher'] };
const school = { tenantId: 't1', organizationId: 'org-1' };
let prisma: TvetCompetencyPrismaMock;
const asPrisma = () => prisma as unknown as PrismaService;

/** Two referenced units, each with one attempt; outcomes by assessor `a1`. */
function seedProjection(value = 'C') {
  prisma.programme_unit_references.findMany.mockResolvedValue([
    { unit_version_id: 'uv-1', unit_key: 'u1' },
    { unit_version_id: 'uv-2', unit_key: 'u2' },
  ]);
  prisma.competency_unit_versions.findMany.mockResolvedValue([
    { id: 'uv-1', rule_version_id: 'rule-1' },
    { id: 'uv-2', rule_version_id: 'rule-1' },
  ]);
  prisma.competency_attempts.findMany.mockResolvedValue([
    { id: 'att-1', unit_version_id: 'uv-1' },
    { id: 'att-2', unit_version_id: 'uv-2' },
  ]);
  prisma.competency_component_outcomes.findMany.mockResolvedValue(
    ['att-1', 'att-2'].flatMap((att) =>
      ['theory', 'practical'].map((k) => ({
        id: `${att}-${k}`,
        attempt_id: att,
        component_key: k,
        value,
        assessor_staff_id: 'a1',
        rule_version_id: 'rule-1',
      })),
    ),
  );
}

beforeEach(() => {
  prisma = makeTvetCompetencyPrisma();
});

describe('loadTvetProgrammeProjection', () => {
  it('derives every referenced unit, school-scoped', async () => {
    seedProjection();
    const p = await loadTvetProgrammeProjection(
      asPrisma(),
      school,
      'stu-1',
      'p1',
    );
    expect(p.assessorIds).toEqual(['a1']);
    expect(p.rows.map((r) => [r.unitKey, r.derivation.state])).toEqual([
      ['u1', 'assessed'],
      ['u2', 'assessed'],
    ]);
    expect(
      prisma.competency_attempts.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      student_id: 'stu-1',
    });
  });

  it('a unit with no attempt is unassessed; an empty attempt is pending', async () => {
    seedProjection();
    prisma.competency_attempts.findMany.mockResolvedValue([
      { id: 'att-1', unit_version_id: 'uv-1' },
    ]);
    prisma.competency_component_outcomes.findMany.mockResolvedValue([]);
    const p = await loadTvetProgrammeProjection(
      asPrisma(),
      school,
      'stu-1',
      'p1',
    );
    expect(p.rows.map((r) => r.derivation.state)).toEqual([
      'pending',
      'unassessed',
    ]);
  });

  it('excludes invalidated outcomes from the derivation', async () => {
    seedProjection();
    prisma.competency_outcome_invalidations.findMany.mockResolvedValue([
      { outcome_id: 'att-1-theory' },
    ]);
    const p = await loadTvetProgrammeProjection(
      asPrisma(),
      school,
      'stu-1',
      'p1',
    );
    expect(p.rows[0].derivation.state).not.toBe('assessed');
    expect(p.rows[1].derivation.state).toBe('assessed');
  });

  it('refuses a programme above the snapshot cap', async () => {
    prisma.programme_unit_references.findMany.mockResolvedValue(
      Array.from({ length: 501 }, (_, i) => ({
        unit_version_id: `uv-${i}`,
        unit_key: `k${i}`,
      })),
    );
    await expect(
      loadTvetProgrammeProjection(asPrisma(), school, 'stu-1', 'p1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses evidence above the snapshot cap', async () => {
    seedProjection();
    prisma.competency_component_outcomes.findMany.mockResolvedValue(
      Array.from({ length: 10_001 }, (_, i) => ({ id: `o${i}` })),
    );
    await expect(
      loadTvetProgrammeProjection(asPrisma(), school, 'stu-1', 'p1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a reference whose unit version is unavailable', async () => {
    seedProjection();
    prisma.competency_unit_versions.findMany.mockResolvedValue([
      { id: 'uv-1', rule_version_id: 'rule-1' },
    ]);
    await expect(
      loadTvetProgrammeProjection(asPrisma(), school, 'stu-1', 'p1'),
    ).rejects.toThrow('A referenced unit version is unavailable');
  });
});

describe('TvetCompetencyAwardsService.decide', () => {
  const dto = {
    organization_id: 'org-1',
    intent_id: 'i-4',
    program_id: 'p1',
    decision: 'award',
    reason: 'All units competent',
    rule_version_id: 'rule-1',
  } as unknown as TvetCompetencyAwardDecisionDto;
  const digest = tvetCompetencyRequestDigest(
    'award.decide',
    { student_id: 'stu-1' },
    dto,
  );
  const decide = (d = dto, a = actor) =>
    new TvetCompetencyAwardsService(asPrisma()).decide('t1', 'stu-1', d, a);
  beforeEach(() => {
    prisma.programs.findFirst.mockResolvedValue({ id: 'p1' });
    prisma.competency_award_decisions.create.mockResolvedValue({
      id: 'd-1',
      decision: 'award',
      request_digest: digest,
    });
    seedProjection();
  });

  it('denies by default without a grant', async () => {
    await expect(decide(dto, denied)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
  });

  it('records an award for an eligible learner with its evidence set', async () => {
    await expect(decide()).resolves.toEqual({ id: 'd-1', decision: 'award' });
    const data = prisma.competency_award_decisions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      decided_by: 'staff-1',
      rule_version_id: 'rule-1',
      supersedes: null,
    });
    expect(data.evidence_set).toHaveLength(4);
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'tvet.competency.award.decide',
    );
  });

  it('refuses an award when a required unit is not yet competent', async () => {
    seedProjection('NYC');
    await expect(decide()).rejects.toBeInstanceOf(DomainException);
    expect(prisma.competency_award_decisions.create).not.toHaveBeenCalled();
  });

  it('refuses a decider who assessed the learner', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'a1' });
    await expect(decide()).rejects.toBeInstanceOf(DomainException);
    expect(prisma.competency_award_decisions.create).not.toHaveBeenCalled();
  });

  it('reports no rule when the programme has no award rule', async () => {
    prisma.competency_rule_versions.findFirst.mockResolvedValue(null);
    await expect(decide()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_AWARD_NO_RULE,
    });
    expect(prisma.programme_unit_references.findMany).not.toHaveBeenCalled();
  });

  it('treats a rule without an award rule as no rule', async () => {
    const { awardRule: _a, ...noAward } = TVET_RULE_ROW.definition;
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      ...TVET_RULE_ROW,
      definition: { ...noAward, awardRule: null },
    });
    await expect(decide()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_AWARD_NO_RULE,
    });
  });

  it('refuses a stale base decision', async () => {
    prisma.competency_award_decisions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'd-0' });
    await expect(decide()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_DECISION_STALE_BASE,
    });
  });

  it('replays a stored intent', async () => {
    prisma.competency_award_decisions.findFirst.mockResolvedValue({
      id: 'd-1',
      request_digest: digest,
    });
    await expect(decide()).resolves.toEqual({ id: 'd-1' });
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('answers not-found for a programme of another school', async () => {
    prisma.programs.findFirst.mockResolvedValue(null);
    await expect(decide()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps a unique violation to a conflict and rethrows others', async () => {
    prisma.$transaction.mockRejectedValueOnce(tvetUniqueViolation());
    await expect(decide()).rejects.toBeInstanceOf(ConflictException);
    prisma.$transaction.mockRejectedValueOnce(new Error('z'));
    await expect(decide()).rejects.toThrow('z');
  });
});

describe('TvetCompetencyProgrammeReferencesService', () => {
  const dto = {
    organization_id: 'org-1',
    intent_id: 'i-5',
    unit_version_id: 'uv-1',
  } as unknown as TvetCompetencyCreateProgrammeReferenceDto;
  const digest = tvetCompetencyRequestDigest(
    'programme_reference.create',
    { program_id: 'p1' },
    dto,
  );
  const create = (a = actor) =>
    new TvetCompetencyProgrammeReferencesService(
      asPrisma(),
    ).createProgrammeReference('t1', 'p1', dto, a);
  beforeEach(() => {
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv-1',
      unit_key: 'u1',
      organization_id: 'org-1',
    });
    prisma.programs.findFirst.mockResolvedValue({ organization_id: 'org-1' });
    prisma.programme_unit_references.create.mockResolvedValue({ id: 'r-1' });
  });

  it('denies by default without a grant', async () => {
    await expect(create(denied)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
  });

  it('creates a reference with an audit row', async () => {
    await expect(create()).resolves.toEqual({ id: 'r-1' });
    expect(
      prisma.programme_unit_references.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      program_id: 'p1',
      unit_key: 'u1',
      created_by: 'staff-1',
    });
    expect(prisma.programs.findFirst.mock.calls[0][0].where).toEqual({
      id: 'p1',
      tenant_id: 't1',
    });
  });

  it('replays a stored intent', async () => {
    const prior = { id: 'r-1', request_digest: digest };
    prisma.programme_unit_references.findFirst.mockResolvedValue(prior);
    await expect(create()).resolves.toEqual({ id: 'r-1' });
    expect(prisma.programme_unit_references.create).not.toHaveBeenCalled();
  });

  it('answers not-found for an unknown programme or unit', async () => {
    prisma.programs.findFirst.mockResolvedValue(null);
    await expect(create()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a programme of another school', async () => {
    prisma.programs.findFirst.mockResolvedValue({ organization_id: 'org-2' });
    await expect(create()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
    });
  });

  it('maps a duplicate reference to a conflict and rethrows others', async () => {
    prisma.$transaction.mockRejectedValueOnce(tvetUniqueViolation());
    await expect(create()).rejects.toBeInstanceOf(ConflictException);
    prisma.$transaction.mockRejectedValueOnce(new Error('q'));
    await expect(create()).rejects.toThrow('q');
  });
});
