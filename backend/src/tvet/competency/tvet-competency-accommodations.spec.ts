import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { TvetCompetencyAccommodationsService } from './tvet-competency-accommodations.service';
import { TvetCompetencyProgrammeReferencesService } from './tvet-competency-programme-references.service';
import {
  makeTvetPrisma,
  tvetActor,
  tvetRuleDefinition,
  uniqueViolation,
} from './tvet-competency-prisma-mock.spec-helper';

const caps = jest.requireActual(
  '../../common/capabilities/tvet-competency.capabilities',
);

function base() {
  const prisma = makeTvetPrisma();
  prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
  prisma.staff.findFirst.mockResolvedValue({ id: 'staff1' });
  prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
  prisma.audit_logs.create.mockResolvedValue({});
  return prisma;
}

describe('TvetCompetencyAccommodationsService', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  const dto = (over: Record<string, unknown> = {}) =>
    ({
      organization_id: 'org1',
      intent_id: 'i1',
      student_id: 'st1',
      unit_version_id: 'uv1',
      rule_version_id: 'r1',
      accommodation_key: 'oral-alt',
      approval_reference: 'ref-1',
      withdrawn: false,
      ...over,
    }) as never;

  function setup() {
    const prisma = base();
    prisma.competency_accommodations.findFirst.mockResolvedValue(null);
    prisma.competency_unit_versions.findFirst.mockResolvedValue({ id: 'uv1' });
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'r1',
      version_no: 1,
      definition: tvetRuleDefinition(),
    });
    prisma.competency_accommodations.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'acc1', ...data }),
    );
    return { prisma, svc: new TvetCompetencyAccommodationsService(prisma) };
  }
  const approve = (s: TvetCompetencyAccommodationsService, d = dto()) =>
    s.approveAccommodation('t1', d, tvetActor());

  it('is denied for every role while no grant is mapped', async () => {
    spy.mockRestore();
    const { prisma, svc } = setup();
    await expect(approve(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    spy = jest.spyOn(caps, 'assertTvetCompetencyCapability');
  });

  it('records an approval bound to the school unit version, rule and approver', async () => {
    const { prisma, svc } = setup();
    const out = await approve(svc);
    expect(
      prisma.competency_unit_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({
      id: 'uv1',
      tenant_id: 't1',
      organization_id: 'org1',
      rule_version_id: 'r1',
    });
    expect(
      prisma.competency_accommodations.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      approved_by: 'staff1',
      supersedes: null,
      withdrawn: false,
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'tvet.competency.accommodation.approve',
    );
    expect(out).not.toHaveProperty('request_digest');
  });

  it('is not-found for a unit version of another school or rule', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(approve(svc)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.competency_accommodations.create).not.toHaveBeenCalled();
  });

  it('only supersedes a record of the same learner and unit version', async () => {
    const { prisma, svc } = setup();
    prisma.competency_accommodations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(
      approve(svc, dto({ supersedes: 'acc0' })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.competency_accommodations.findFirst.mock.calls[1][0].where,
    ).toEqual({
      id: 'acc0',
      tenant_id: 't1',
      organization_id: 'org1',
      student_id: 'st1',
      unit_version_id: 'uv1',
    });
    prisma.competency_accommodations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'acc0' });
    await approve(svc, dto({ supersedes: 'acc0' }));
    expect(
      prisma.competency_accommodations.create.mock.calls[0][0].data.supersedes,
    ).toBe('acc0');
  });

  it('refuses an accommodation key the rule does not define', async () => {
    const { prisma, svc } = setup();
    await expect(
      approve(svc, dto({ accommodation_key: 'nope' })),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_ACCOMMODATION_UNAPPROVED,
    });
    expect(prisma.competency_accommodations.create).not.toHaveBeenCalled();
  });

  it('replays an identical intent, refuses a different one, handles races', async () => {
    const { prisma, svc } = setup();
    await approve(svc);
    const digest =
      prisma.competency_accommodations.create.mock.calls[0][0].data
        .request_digest;
    prisma.competency_accommodations.create.mockClear();
    prisma.competency_accommodations.findFirst.mockResolvedValue({
      id: 'acc1',
      request_digest: digest,
    });
    await expect(approve(svc)).resolves.toEqual({ id: 'acc1' });
    expect(prisma.competency_accommodations.create).not.toHaveBeenCalled();
    prisma.competency_accommodations.findFirst.mockResolvedValue({
      id: 'acc1',
      request_digest: 'other',
    });
    await expect(approve(svc)).rejects.toBeInstanceOf(ConflictException);

    prisma.competency_accommodations.findFirst.mockResolvedValue(null);
    prisma.competency_accommodations.create.mockRejectedValue(
      uniqueViolation(),
    );
    await expect(approve(svc)).rejects.toBeInstanceOf(ConflictException);
    const boom = new Error('db');
    prisma.competency_accommodations.create.mockRejectedValue(boom);
    await expect(approve(svc)).rejects.toBe(boom);
  });
});

describe('TvetCompetencyProgrammeReferencesService', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  const dto = () =>
    ({
      organization_id: 'org1',
      intent_id: 'i1',
      unit_version_id: 'uv1',
    }) as never;

  function setup() {
    const prisma = base();
    prisma.programme_unit_references.findFirst.mockResolvedValue(null);
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv1',
      unit_key: 'u1',
      organization_id: 'org1',
    });
    prisma.programs.findFirst.mockResolvedValue({ organization_id: 'org1' });
    prisma.programme_unit_references.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'ref1', ...data }),
    );
    return {
      prisma,
      svc: new TvetCompetencyProgrammeReferencesService(prisma),
    };
  }
  const create = (s: TvetCompetencyProgrammeReferencesService) =>
    s.createProgrammeReference('t1', 'p1', dto(), tvetActor());

  it('is denied while no grant is mapped', async () => {
    spy.mockRestore();
    const { svc } = setup();
    await expect(create(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
    spy = jest.spyOn(caps, 'assertTvetCompetencyCapability');
  });

  it('links a programme to an exact unit version of its own school', async () => {
    const { prisma, svc } = setup();
    await create(svc);
    expect(prisma.programs.findFirst.mock.calls[0][0].where).toEqual({
      id: 'p1',
      tenant_id: 't1',
    });
    expect(
      prisma.programme_unit_references.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      program_id: 'p1',
      unit_version_id: 'uv1',
      unit_key: 'u1',
      created_by: 'staff1',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a programme of another school as a wrong-school reference', async () => {
    const { prisma, svc } = setup();
    prisma.programs.findFirst.mockResolvedValue({ organization_id: 'orgX' });
    await expect(create(svc)).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
    });
    expect(prisma.programme_unit_references.create).not.toHaveBeenCalled();
  });

  it('is not-found for a missing unit version or programme', async () => {
    const { prisma, svc } = setup();
    prisma.programs.findFirst.mockResolvedValue(null);
    await expect(create(svc)).rejects.toBeInstanceOf(NotFoundException);
    prisma.programs.findFirst.mockResolvedValue({ organization_id: 'org1' });
    prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
    await expect(create(svc)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('replays, refuses a reused intent, and maps duplicates to a conflict', async () => {
    const { prisma, svc } = setup();
    await create(svc);
    const digest =
      prisma.programme_unit_references.create.mock.calls[0][0].data
        .request_digest;
    prisma.programme_unit_references.create.mockClear();
    prisma.programme_unit_references.findFirst.mockResolvedValue({
      id: 'ref1',
      request_digest: digest,
    });
    await expect(create(svc)).resolves.toMatchObject({ id: 'ref1' });
    expect(prisma.programme_unit_references.create).not.toHaveBeenCalled();
    prisma.programme_unit_references.findFirst.mockResolvedValue({
      id: 'ref1',
      request_digest: 'other',
    });
    await expect(create(svc)).rejects.toBeInstanceOf(ConflictException);
    prisma.programme_unit_references.findFirst.mockResolvedValue(null);
    prisma.programme_unit_references.create.mockRejectedValue(
      uniqueViolation(),
    );
    await expect(create(svc)).rejects.toBeInstanceOf(ConflictException);
    const boom = new Error('db');
    prisma.programme_unit_references.create.mockRejectedValue(boom);
    await expect(create(svc)).rejects.toBe(boom);
  });
});
