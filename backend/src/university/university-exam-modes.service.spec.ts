import { ConflictException } from '@nestjs/common';
import { UniversityExamModesService } from './university-exam-modes.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { SetExamModeDto } from './dto/university-exam-mode.dto';

describe('FR-001 examination mode activation', () => {
  const TENANT = 'tenant-1';
  const INTENT = '00000000-0000-0000-0000-0000000000b1';
  const context = universityTestContext(TENANT, 'officer-1');
  const approveWritten: SetExamModeDto = {
    exam_mode: 'written',
    decision: 'approve',
    authority_ref: 'senate-minute-7',
    reason: ' Written examinations approved ',
    intent_id: INTENT,
  };

  const prisma = {
    university_exam_mode_activations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };
  let service: UniversityExamModesService;

  /** Latest-activation lookups return `latest`; intent replays return `replay`. */
  const stubRows = (latest: unknown, replay: unknown = null) =>
    prisma.university_exam_mode_activations.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(where.intent_id ? replay : latest),
    );

  beforeEach(() => {
    service = new UniversityExamModesService(
      prisma as unknown as PrismaService,
    );
    stubRows(null);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-001: approving written creates version 1 for written only', async () => {
    prisma.university_exam_mode_activations.create.mockResolvedValue({
      id: 'm1',
    });

    await expect(service.setMode(context, approveWritten)).resolves.toEqual({
      id: 'm1',
    });
    expect(
      prisma.university_exam_mode_activations.create,
    ).toHaveBeenCalledTimes(1);
    expect(prisma.university_exam_mode_activations.create).toHaveBeenCalledWith(
      {
        data: {
          tenant_id: TENANT,
          exam_mode: 'written',
          activation_version: 1,
          status: 'approved',
          authority_ref: 'senate-minute-7',
          reason: 'Written examinations approved',
          actor_user_id: 'officer-1',
          intent_id: INTENT,
        },
      },
    );
  });

  it('FR-001: approving written never approves oral, practical, competency or external', async () => {
    prisma.university_exam_mode_activations.create.mockResolvedValue({
      id: 'm1',
    });

    await service.setMode(context, approveWritten);

    const data =
      prisma.university_exam_mode_activations.create.mock.calls[0][0].data;
    expect(data.exam_mode).toBe('written');
    expect(
      prisma.university_exam_mode_activations.create,
    ).toHaveBeenCalledTimes(1);
  });

  it('FR-001: a later oral approval is versioned after the latest oral version', async () => {
    stubRows({ exam_mode: 'oral', status: 'withdrawn', activation_version: 2 });
    prisma.university_exam_mode_activations.create.mockResolvedValue({
      id: 'm3',
    });

    await service.setMode(context, {
      ...approveWritten,
      exam_mode: 'oral',
      intent_id: '00000000-0000-0000-0000-0000000000b2',
    });

    expect(
      prisma.university_exam_mode_activations.create.mock.calls[0][0].data,
    ).toMatchObject({
      exam_mode: 'oral',
      activation_version: 3,
      status: 'approved',
    });
  });

  it('FR-001: withdrawal appends a new version and keeps the approved history', async () => {
    stubRows({
      exam_mode: 'written',
      status: 'approved',
      activation_version: 1,
    });
    prisma.university_exam_mode_activations.create.mockResolvedValue({
      id: 'm4',
    });

    await service.setMode(context, { ...approveWritten, decision: 'withdraw' });

    expect(prisma.university_exam_mode_activations.create).toHaveBeenCalledWith(
      {
        data: expect.objectContaining({
          exam_mode: 'written',
          activation_version: 2,
          status: 'withdrawn',
        }),
      },
    );
    expect(
      prisma.university_exam_mode_activations.findFirst,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, exam_mode: 'written' },
      orderBy: { activation_version: 'desc' },
    });
  });

  it('FR-001: a second approval of an already approved mode conflicts without writing', async () => {
    stubRows({
      exam_mode: 'written',
      status: 'approved',
      activation_version: 1,
    });

    await expect(service.setMode(context, approveWritten)).rejects.toThrow(
      ConflictException,
    );
    expect(
      prisma.university_exam_mode_activations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-001: withdrawing a mode that is not approved conflicts without writing', async () => {
    await expect(
      service.setMode(context, { ...approveWritten, decision: 'withdraw' }),
    ).rejects.toThrow(ConflictException);
    expect(
      prisma.university_exam_mode_activations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-001: a replayed intent returns the original decision and does not write', async () => {
    const original = { id: 'm1', exam_mode: 'written', status: 'approved' };
    stubRows(null, original);

    await expect(service.setMode(context, approveWritten)).resolves.toBe(
      original,
    );
    expect(
      prisma.university_exam_mode_activations.create,
    ).not.toHaveBeenCalled();
  });

  it('FR-001: reusing an intent for another mode decision conflicts', async () => {
    stubRows(null, { id: 'm1', exam_mode: 'oral', status: 'approved' });

    await expect(service.setMode(context, approveWritten)).rejects.toThrow(
      ConflictException,
    );
  });

  it('FR-001: a racing decision that loses the version key conflicts', async () => {
    prisma.university_exam_mode_activations.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(service.setMode(context, approveWritten)).rejects.toThrow(
      ConflictException,
    );
  });

  it('FR-001: lists activation history scoped to the tenant, capped at 100', async () => {
    prisma.university_exam_mode_activations.findMany.mockResolvedValue([]);

    await service.listModes(context);

    expect(
      prisma.university_exam_mode_activations.findMany,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT },
      orderBy: [{ exam_mode: 'asc' }, { activation_version: 'desc' }],
      take: 100,
    });
  });
});
