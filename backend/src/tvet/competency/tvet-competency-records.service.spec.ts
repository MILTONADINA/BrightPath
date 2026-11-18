import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyApproveAccommodationDto,
  TvetCompetencyOpenAttemptDto,
  TvetCompetencyRecordOutcomeDto,
} from '../dto/tvet-competency-versions.dto';
import { TvetCompetencyAccommodationsService } from './tvet-competency-accommodations.service';
import { TvetCompetencyAttemptsService } from './tvet-competency-attempts.service';
import { tvetCompetencyRequestDigest } from './tvet-competency-intent';
import { TvetCompetencyOutcomesService } from './tvet-competency-outcomes.service';
import {
  makeTvetCompetencyPrisma,
  tvetGrantedActor as actor,
  tvetUniqueViolation,
  type TvetCompetencyPrismaMock,
} from './tvet-competency-prisma.spec-helper';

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
const notGranted = { code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED };

let prisma: TvetCompetencyPrismaMock;
beforeEach(() => {
  prisma = makeTvetCompetencyPrisma();
});
const asPrisma = () => prisma as unknown as PrismaService;

describe('TvetCompetencyAttemptsService.openAttempt', () => {
  const dto = {
    organization_id: 'org-1',
    intent_id: 'i-1',
    unit_version_id: 'uv-1',
    safety_confirmations: [],
  } as unknown as TvetCompetencyOpenAttemptDto;
  const digest = tvetCompetencyRequestDigest(
    'attempt.open',
    { student_id: 'stu-1', unit_key: 'U1' },
    dto,
  );
  const open = () =>
    new TvetCompetencyAttemptsService(asPrisma()).openAttempt(
      't1',
      'stu-1',
      'U1',
      dto,
      actor,
    );
  beforeEach(() => {
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv-1',
      rule_version_id: 'rule-1',
    });
    prisma.competency_attempts.create.mockResolvedValue({
      id: 'att-1',
      attempt_no: 1,
      request_digest: digest,
    });
  });

  it('denies by default without a grant', async () => {
    await expect(
      new TvetCompetencyAttemptsService(asPrisma()).openAttempt(
        't1',
        'stu-1',
        'U1',
        dto,
        denied,
      ),
    ).rejects.toMatchObject(notGranted);
  });

  it('opens attempt 1 with an audit row, scoped to tenant and school', async () => {
    const res = await open();
    expect(res).toEqual({ id: 'att-1', attempt_no: 1, outcomes: [] });
    expect(
      prisma.competency_attempts.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      student_id: 'stu-1',
      attempt_no: 1,
      opened_by: 'staff-1',
      appeal_state: 'none',
      request_digest: digest,
    });
    expect(prisma.competency_attempts.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      organization_id: 'org-1',
      student_id: 'stu-1',
      unit_version_id: 'uv-1',
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'tvet.competency.attempt.open',
    );
  });

  it('replays a stored intent with its outcomes and no new effect', async () => {
    prisma.competency_attempts.findFirst.mockResolvedValue({
      id: 'att-1',
      request_digest: digest,
    });
    prisma.competency_component_outcomes.findMany.mockResolvedValue([
      { id: 'o1', request_digest: 'x' },
    ]);
    const res = await open();
    expect(res).toEqual({ id: 'att-1', outcomes: [{ id: 'o1' }] });
    expect(prisma.competency_attempts.create).not.toHaveBeenCalled();
  });

  it('answers not-found for a learner of another school', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(open()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers not-found for an unknown unit version', async () => {
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(open()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses once the policy attempt limit is reached', async () => {
    prisma.competency_attempts.findMany.mockResolvedValue(
      [3, 2, 1].map((n) => ({ attempt_no: n, opened_at: new Date() })),
    );
    await expect(open()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ATTEMPTS_EXHAUSTED,
    });
  });

  it('returns the concurrent winner after a unique violation', async () => {
    prisma.competency_attempts.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'att-9', request_digest: digest });
    prisma.$transaction.mockRejectedValue(tvetUniqueViolation());
    await expect(open()).resolves.toEqual({ id: 'att-9', outcomes: [] });
  });

  it('reports a conflict when the violation has no winner', async () => {
    prisma.$transaction.mockRejectedValue(tvetUniqueViolation());
    await expect(open()).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows unrelated failures', async () => {
    prisma.$transaction.mockRejectedValue(new Error('db down'));
    await expect(open()).rejects.toThrow('db down');
  });
});

describe('TvetCompetencyOutcomesService.recordOutcome', () => {
  const dto = {
    organization_id: 'org-1',
    intent_id: 'i-2',
    component_key: 'theory',
    value: 'C',
    evidence_form: 'written',
    evidence_refs: ['ref-1'],
  } as unknown as TvetCompetencyRecordOutcomeDto;
  const digest = tvetCompetencyRequestDigest(
    'outcome.record',
    { attempt_id: 'att-1' },
    dto,
  );
  const record = (d = dto, a = actor) =>
    new TvetCompetencyOutcomesService(asPrisma()).recordOutcome(
      't1',
      'att-1',
      d,
      a,
    );
  const now = Date.now();
  beforeEach(() => {
    prisma.competency_attempts.findFirst.mockResolvedValue({
      id: 'att-1',
      student_id: 'stu-1',
      unit_version_id: 'uv-1',
      rule_version_id: 'rule-1',
    });
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      unit_key: 'U1',
    });
    prisma.competency_assessor_qualifications.findMany.mockResolvedValue([
      {
        rule_version_id: 'rule-1',
        unit_key: 'U1',
        valid_from: new Date(now - 86_400_000),
        valid_until: null,
        external: false,
      },
    ]);
    prisma.competency_component_outcomes.create.mockResolvedValue({
      id: 'o-1',
      value: 'C',
      request_digest: digest,
    });
  });

  it('denies by default without a grant', async () => {
    await expect(record(dto, denied)).rejects.toMatchObject(notGranted);
  });

  it('records an outcome by a qualified independent assessor', async () => {
    await expect(record()).resolves.toEqual({ id: 'o-1', value: 'C' });
    const data =
      prisma.competency_component_outcomes.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      attempt_id: 'att-1',
      assessor_staff_id: 'staff-1',
      accommodation_id: null,
    });
    expect(
      prisma.tvet_unit_instructor_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: 't1', instructor_id: 'staff-1' });
  });

  it('replays a stored intent', async () => {
    prisma.competency_component_outcomes.findFirst.mockResolvedValue({
      id: 'o-1',
      request_digest: digest,
    });
    await expect(record()).resolves.toEqual({ id: 'o-1' });
    expect(prisma.competency_attempts.findFirst).not.toHaveBeenCalled();
  });

  it('answers not-found for an attempt of another school', async () => {
    prisma.competency_attempts.findFirst.mockResolvedValue(null);
    await expect(record()).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.competency_unit_versions.findFirst).not.toHaveBeenCalled();
  });

  it('answers not-found when the unit version is gone', async () => {
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(record()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an unqualified assessor', async () => {
    prisma.competency_assessor_qualifications.findMany.mockResolvedValue([]);
    await expect(record()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ASSESSOR_NOT_QUALIFIED,
    });
  });

  it("refuses the learner's own trainer", async () => {
    prisma.tvet_unit_instructor_assignments.findFirst.mockResolvedValue({
      id: 'asg',
    });
    await expect(record()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ASSESSOR_NOT_INDEPENDENT,
    });
  });

  it('accepts an alternative form under an approved, unsuperseded accommodation', async () => {
    prisma.competency_accommodations.findMany.mockResolvedValue([
      {
        id: 'acc-1',
        accommodation_key: 'oral-alt',
        student_id: 'stu-1',
        unit_version_id: 'uv-1',
        rule_version_id: 'rule-1',
        approved_by: 'staff-2',
        approval_reference: 'REF',
        withdrawn: false,
        supersedes: null,
      },
    ]);
    await record({
      ...dto,
      evidence_form: 'oral',
      accommodation_id: 'acc-1',
    } as TvetCompetencyRecordOutcomeDto);
    expect(
      prisma.competency_component_outcomes.create.mock.calls[0][0].data
        .accommodation_id,
    ).toBe('acc-1');
  });

  it('treats a superseded accommodation as withdrawn', async () => {
    const base = {
      accommodation_key: 'oral-alt',
      student_id: 'stu-1',
      unit_version_id: 'uv-1',
      rule_version_id: 'rule-1',
      approved_by: 'staff-2',
      approval_reference: 'REF',
      withdrawn: false,
    };
    prisma.competency_accommodations.findMany.mockResolvedValue([
      { ...base, id: 'acc-2', supersedes: 'acc-1' },
      { ...base, id: 'acc-1', supersedes: null },
    ]);
    await expect(
      record({
        ...dto,
        evidence_form: 'oral',
        accommodation_id: 'acc-1',
      } as TvetCompetencyRecordOutcomeDto),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ACCOMMODATION_UNAPPROVED,
    });
  });

  it('refuses a second outcome by the same assessor for a component', async () => {
    prisma.competency_component_outcomes.findMany.mockResolvedValue([
      { component_key: 'theory', assessor_staff_id: 'staff-1' },
    ]);
    await expect(record()).rejects.toHaveProperty('code');
    expect(prisma.competency_component_outcomes.create).not.toHaveBeenCalled();
  });

  it('maps a racing unique violation to the immutable-outcome code', async () => {
    prisma.$transaction.mockRejectedValue(tvetUniqueViolation());
    await expect(record()).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_OUTCOME_IMMUTABLE,
    });
  });

  it('rethrows unrelated failures', async () => {
    prisma.$transaction.mockRejectedValue(new Error('x'));
    await expect(record()).rejects.toThrow('x');
  });
});

describe('TvetCompetencyAccommodationsService.approveAccommodation', () => {
  const dto = {
    organization_id: 'org-1',
    intent_id: 'i-3',
    student_id: 'stu-1',
    unit_version_id: 'uv-1',
    rule_version_id: 'rule-1',
    accommodation_key: 'oral-alt',
    approval_reference: 'REF',
    withdrawn: false,
  } as unknown as TvetCompetencyApproveAccommodationDto;
  const digest = tvetCompetencyRequestDigest('accommodation.approve', {}, dto);
  const approve = (d = dto, a = actor) =>
    new TvetCompetencyAccommodationsService(asPrisma()).approveAccommodation(
      't1',
      d,
      a,
    );
  beforeEach(() => {
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv-1',
    });
    prisma.competency_accommodations.create.mockResolvedValue({
      id: 'acc-1',
      request_digest: digest,
    });
  });

  it('denies by default without a grant', async () => {
    await expect(approve(dto, denied)).rejects.toMatchObject(notGranted);
  });

  it('approves with an audit row, school-scoped', async () => {
    await expect(approve()).resolves.toEqual({ id: 'acc-1' });
    expect(
      prisma.competency_accommodations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org-1',
      approved_by: 'staff-1',
      supersedes: null,
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'tvet.competency.accommodation.approve',
    );
  });

  it('replays a stored intent', async () => {
    prisma.competency_accommodations.findFirst.mockResolvedValue({
      id: 'acc-1',
      request_digest: digest,
    });
    await expect(approve()).resolves.toEqual({ id: 'acc-1' });
    expect(prisma.competency_accommodations.create).not.toHaveBeenCalled();
  });

  it('supersedes a record of the same learner and unit', async () => {
    prisma.competency_accommodations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'acc-0' });
    await approve({ ...dto, supersedes: 'acc-0' });
    expect(
      prisma.competency_accommodations.findFirst.mock.calls[1][0].where,
    ).toMatchObject({ id: 'acc-0', tenant_id: 't1', student_id: 'stu-1' });
    expect(
      prisma.competency_accommodations.create.mock.calls[0][0].data.supersedes,
    ).toBe('acc-0');
  });

  it('answers not-found for a superseded id outside scope', async () => {
    await expect(
      approve({ ...dto, supersedes: 'acc-x' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('answers not-found for an unknown unit version', async () => {
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(approve()).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an accommodation the rule does not define', async () => {
    await expect(
      approve({ ...dto, accommodation_key: 'nope' }),
    ).rejects.toBeInstanceOf(Error);
    expect(prisma.competency_accommodations.create).not.toHaveBeenCalled();
  });

  it('maps a unique violation to a conflict', async () => {
    prisma.$transaction.mockRejectedValue(tvetUniqueViolation());
    await expect(approve()).rejects.toBeInstanceOf(ConflictException);
  });

  it('rethrows unrelated failures', async () => {
    prisma.$transaction.mockRejectedValue(new Error('y'));
    await expect(approve()).rejects.toThrow('y');
  });
});
