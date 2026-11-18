import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { TvetCompetencyAttemptsService } from './tvet-competency-attempts.service';
import { TvetCompetencyOutcomesService } from './tvet-competency-outcomes.service';
import {
  loadTvetAccommodations,
  loadTvetAssessorContext,
  stripTvetDigest,
} from './tvet-competency-attempts.helper';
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
const openDto = (over: Record<string, unknown> = {}) =>
  ({
    organization_id: 'org1',
    intent_id: 'i1',
    unit_version_id: 'uv1',
    safety_confirmations: [],
    ...over,
  }) as never;
const outDto = (over: Record<string, unknown> = {}) =>
  ({
    organization_id: 'org1',
    intent_id: 'o1',
    component_key: 'theory',
    value: 'C',
    evidence_form: 'written',
    evidence_refs: ['ref'],
    ...over,
  }) as never;

function base() {
  const prisma = makeTvetPrisma();
  prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
  prisma.staff.findFirst.mockResolvedValue({ id: 'staff1' });
  prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
  prisma.competency_rule_versions.findFirst.mockResolvedValue({
    id: 'r1',
    version_no: 1,
    definition: tvetRuleDefinition(),
  });
  prisma.audit_logs.create.mockResolvedValue({});
  return prisma;
}

describe('TvetCompetencyAttemptsService', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  function setup() {
    const prisma = base();
    prisma.competency_attempts.findFirst.mockResolvedValue(null);
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv1',
      rule_version_id: 'r1',
    });
    prisma.competency_attempts.findMany.mockResolvedValue([]);
    prisma.competency_attempts.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'a1', ...data }),
    );
    return { prisma, svc: new TvetCompetencyAttemptsService(prisma) };
  }
  const open = (svc: TvetCompetencyAttemptsService, d = openDto()) =>
    svc.openAttempt('t1', 'st1', 'unit-a', d, tvetActor());

  it('opens attempt 1 with every lookup predicated on tenant and school', async () => {
    const { prisma, svc } = setup();
    const out = await open(svc);
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
    });
    expect(
      prisma.competency_unit_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'uv1',
      unit_key: 'unit-a',
      tenant_id: 't1',
      organization_id: 'org1',
    });
    expect(prisma.competency_attempts.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      student_id: 'st1',
      unit_version_id: 'uv1',
    });
    expect(
      prisma.competency_attempts.create.mock.calls[0][0].data,
    ).toMatchObject({
      attempt_no: 1,
      opened_by: 'staff1',
      appeal_state: 'none',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(out).toMatchObject({ id: 'a1', outcomes: [] });
    expect(out).not.toHaveProperty('request_digest');
  });

  it('refuses an unknown unit version of this school without writing', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(open(svc)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.competency_attempts.create).not.toHaveBeenCalled();
  });

  it('refuses a reassessment once the attempts are exhausted', async () => {
    const { prisma, svc } = setup();
    prisma.competency_attempts.findMany.mockResolvedValue([
      { attempt_no: 3, opened_at: new Date() },
      { attempt_no: 2, opened_at: new Date() },
      { attempt_no: 1, opened_at: new Date() },
    ]);
    await expect(open(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ATTEMPTS_EXHAUSTED,
    });
    expect(prisma.competency_attempts.create).not.toHaveBeenCalled();
  });

  it('replays the stored attempt and its outcomes for an identical intent', async () => {
    const { prisma, svc } = setup();
    await open(svc);
    const digest =
      prisma.competency_attempts.create.mock.calls[0][0].data.request_digest;
    prisma.competency_attempts.create.mockClear();
    prisma.competency_attempts.findFirst.mockResolvedValue({
      id: 'a1',
      request_digest: digest,
    });
    prisma.competency_component_outcomes.findMany.mockResolvedValue([
      { id: 'o1', request_digest: 'x' },
    ]);
    const out = await open(svc);
    expect(prisma.competency_attempts.create).not.toHaveBeenCalled();
    expect(out).toEqual({ id: 'a1', outcomes: [{ id: 'o1' }] });
    expect(
      prisma.competency_component_outcomes.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: 't1', organization_id: 'org1', attempt_id: 'a1' });
  });

  it('refuses the same intent bound to a different request', async () => {
    const { prisma, svc } = setup();
    prisma.competency_attempts.findFirst.mockResolvedValue({
      id: 'a1',
      request_digest: 'other',
    });
    await expect(open(svc)).rejects.toBeInstanceOf(ConflictException);
  });

  it('resolves a concurrent-open race to the winner, a conflict, or rethrows', async () => {
    const { prisma, svc } = setup();
    await open(svc);
    const digest =
      prisma.competency_attempts.create.mock.calls[0][0].data.request_digest;
    prisma.competency_attempts.create.mockRejectedValue(uniqueViolation());
    prisma.competency_attempts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'aw', request_digest: digest });
    prisma.competency_component_outcomes.findMany.mockResolvedValue([]);
    await expect(open(svc)).resolves.toMatchObject({ id: 'aw' });
    prisma.competency_attempts.findFirst.mockResolvedValue(null);
    await expect(open(svc)).rejects.toBeInstanceOf(ConflictException);
    const boom = new Error('db');
    prisma.competency_attempts.create.mockRejectedValue(boom);
    await expect(open(svc)).rejects.toBe(boom);
  });

  it('is denied while the capability is not granted', async () => {
    spy.mockRestore();
    const { prisma, svc } = setup();
    await expect(open(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    spy = jest.spyOn(caps, 'assertTvetCompetencyCapability');
  });
});

describe('TvetCompetencyOutcomesService', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  function setup() {
    const prisma = base();
    prisma.competency_component_outcomes.findFirst.mockResolvedValue(null);
    prisma.competency_component_outcomes.findMany.mockResolvedValue([]);
    prisma.competency_attempts.findFirst.mockResolvedValue({
      id: 'a1',
      student_id: 'st1',
      unit_version_id: 'uv1',
      rule_version_id: 'r1',
    });
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      unit_key: 'unit-a',
    });
    prisma.competency_assessor_qualifications.findMany.mockResolvedValue([]);
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue(null);
    prisma.competency_accommodations.findMany.mockResolvedValue([]);
    prisma.competency_component_outcomes.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'o1', ...data }),
    );
    return { prisma, svc: new TvetCompetencyOutcomesService(prisma) };
  }
  const record = (svc: TvetCompetencyOutcomesService, d = outDto()) =>
    svc.recordOutcome('t1', 'a1', d, tvetActor());

  it('records an outcome bound to the attempt, school and assessor', async () => {
    const { prisma, svc } = setup();
    const out = await record(svc);
    expect(prisma.competency_attempts.findFirst.mock.calls[0][0].where).toEqual(
      {
        id: 'a1',
        tenant_id: 't1',
        organization_id: 'org1',
      },
    );
    expect(
      prisma.competency_component_outcomes.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      attempt_id: 'a1',
      student_id: 'st1',
      assessor_staff_id: 'staff1',
      accommodation_id: null,
      value: 'C',
    });
    expect(out).toMatchObject({ id: 'o1' });
    expect(out).not.toHaveProperty('request_digest');
  });

  it('is not-found when the attempt or its unit is outside the school', async () => {
    const { prisma, svc } = setup();
    prisma.competency_attempts.findFirst.mockResolvedValue(null);
    await expect(record(svc)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.competency_unit_versions.findFirst).not.toHaveBeenCalled();
    prisma.competency_attempts.findFirst.mockResolvedValue({
      id: 'a1',
      student_id: 'st1',
      unit_version_id: 'uv1',
      rule_version_id: 'r1',
    });
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(record(svc)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a vocabulary value the rule does not define', async () => {
    const { prisma, svc } = setup();
    await expect(record(svc, outDto({ value: 'ZZZ' }))).rejects.toBeDefined();
    expect(prisma.competency_component_outcomes.create).not.toHaveBeenCalled();
  });

  it('refuses a second outcome by the same assessor for a component', async () => {
    const { prisma, svc } = setup();
    prisma.competency_component_outcomes.findMany.mockResolvedValue([
      { component_key: 'theory', assessor_staff_id: 'staff1' },
    ]);
    await expect(record(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE,
    });
  });

  it('refuses an unapproved evidence form without an accommodation', async () => {
    const { prisma, svc } = setup();
    await expect(
      record(svc, outDto({ evidence_form: 'practical' })),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ACCOMMODATION_UNAPPROVED,
    });
    expect(prisma.competency_component_outcomes.create).not.toHaveBeenCalled();
  });

  it('accepts the oral form under an approved accommodation of this learner', async () => {
    const { prisma, svc } = setup();
    prisma.competency_accommodations.findMany.mockResolvedValue([
      {
        id: 'acc1',
        accommodation_key: 'oral-alt',
        student_id: 'st1',
        unit_version_id: 'uv1',
        rule_version_id: 'r1',
        approved_by: 'staff9',
        approval_reference: 'ref',
        withdrawn: false,
        supersedes: null,
      },
    ]);
    await record(
      svc,
      outDto({ evidence_form: 'oral', accommodation_id: 'acc1' }),
    );
    expect(
      prisma.competency_component_outcomes.create.mock.calls[0][0].data
        .accommodation_id,
    ).toBe('acc1');
  });

  it('refuses an unqualified assessor when the rule requires qualification', async () => {
    const { prisma, svc } = setup();
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      definition: tvetRuleDefinition({
        assessorAuthority: {
          requireQualification: true,
          requireIndependence: true,
          requireSecondAssessor: false,
        },
      }),
    });
    await expect(record(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ASSESSOR_NOT_QUALIFIED,
    });
    prisma.competency_assessor_qualifications.findMany.mockResolvedValue([
      {
        rule_version_id: 'r1',
        unit_key: null,
        valid_from: new Date(0),
        valid_until: null,
        external: false,
      },
    ]);
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'asg',
    });
    await expect(record(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ASSESSOR_NOT_INDEPENDENT,
    });
    expect(
      prisma.tvet_unit_instructor_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 't1',
      instructor_id: 'staff1',
      competency_units: {
        unit_code: 'unit-a',
        programs: { organization_id: 'org1' },
      },
    });
  });

  it('replays an identical intent and refuses a different request', async () => {
    const { prisma, svc } = setup();
    await record(svc);
    const digest =
      prisma.competency_component_outcomes.create.mock.calls[0][0].data
        .request_digest;
    prisma.competency_component_outcomes.create.mockClear();
    prisma.competency_component_outcomes.findFirst.mockResolvedValue({
      id: 'o1',
      request_digest: digest,
    });
    await expect(record(svc)).resolves.toEqual({ id: 'o1' });
    expect(prisma.competency_component_outcomes.create).not.toHaveBeenCalled();
    prisma.competency_component_outcomes.findFirst.mockResolvedValue({
      id: 'o1',
      request_digest: 'other',
    });
    await expect(record(svc)).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a unique violation to immutable and rethrows other failures', async () => {
    const { prisma, svc } = setup();
    prisma.competency_component_outcomes.create.mockRejectedValue(
      uniqueViolation(),
    );
    await expect(record(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE,
    });
    const boom = new Error('db');
    prisma.competency_component_outcomes.create.mockRejectedValue(boom);
    await expect(record(svc)).rejects.toBe(boom);
  });
});

describe('attempts helper', () => {
  it('treats a superseded or withdrawn accommodation as withdrawn', async () => {
    const prisma = makeTvetPrisma();
    const row = (id: string, over: Record<string, unknown> = {}) => ({
      id,
      accommodation_key: 'k',
      student_id: 'st1',
      unit_version_id: 'uv1',
      rule_version_id: 'r1',
      approved_by: 's',
      approval_reference: 'ref',
      withdrawn: false,
      supersedes: null,
      ...over,
    });
    prisma.competency_accommodations.findMany.mockResolvedValue([
      row('new', { supersedes: 'old' }),
      row('old'),
      row('gone', { withdrawn: true }),
    ]);
    const out = await loadTvetAccommodations(prisma, SCHOOL, 'st1', 'uv1');
    expect(out.map((r) => [r.id, r.withdrawn])).toEqual([
      ['new', false],
      ['old', true],
      ['gone', true],
    ]);
    expect(
      prisma.competency_accommodations.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      student_id: 'st1',
      unit_version_id: 'uv1',
    });
  });

  it('marks a trainer of the unit and maps qualifications', async () => {
    const prisma = makeTvetPrisma();
    prisma.competency_assessor_qualifications.findMany.mockResolvedValue([
      {
        rule_version_id: 'r',
        unit_key: 'u',
        valid_from: new Date(0),
        valid_until: null,
        external: true,
      },
    ]);
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'x',
    });
    const ctx = await loadTvetAssessorContext(prisma, SCHOOL, 's1', 'u');
    expect(ctx).toMatchObject({
      staffId: 's1',
      trainerOfLearnerForUnit: true,
      declaredConflict: false,
      qualifications: [{ ruleVersionId: 'r', unitKey: 'u', external: true }],
    });
  });

  it('strips only the digest', () => {
    expect(stripTvetDigest({ a: 1, request_digest: 'd' })).toEqual({ a: 1 });
  });
});
