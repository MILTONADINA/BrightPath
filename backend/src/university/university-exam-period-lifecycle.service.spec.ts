import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamPeriodLifecycleService } from './university-exam-period-lifecycle.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-003 exam period publication lifecycle', () => {
  const TENANT = 'tenant-1';
  const ID = '00000000-0000-0000-0000-0000000000a1';
  const context = universityTestContext(TENANT, 'user-1');
  const draft = {
    id: ID,
    tenant_id: TENANT,
    semester_id: 'sem-1',
    name: 'Mid-term',
    start_date: new Date('2026-05-01'),
    end_date: new Date('2026-05-10'),
    status: 'draft',
    version: 1,
    period_key: 'key-1',
    window_opens_at: new Date('2026-05-01T00:00:00.000Z'),
    window_closes_at: new Date('2026-05-15T00:00:00.000Z'),
    window_start_inclusive: true,
    window_end_inclusive: false,
  };

  const tx = {
    university_exam_periods: { updateMany: jest.fn(), create: jest.fn() },
  };
  const prisma = {
    university_exam_periods: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
  };

  let service: UniversityExamPeriodLifecycleService;

  beforeEach(() => {
    service = new UniversityExamPeriodLifecycleService(
      prisma as unknown as PrismaService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-003: publishes a draft with a complete window via compare-and-set', async () => {
    prisma.university_exam_periods.findFirst
      .mockResolvedValueOnce(draft)
      .mockResolvedValueOnce({ ...draft, status: 'published' });
    prisma.university_exam_periods.updateMany.mockResolvedValue({ count: 1 });

    const result = await service.publish(context, ID);

    expect(prisma.university_exam_periods.updateMany).toHaveBeenCalledWith({
      where: {
        id: ID,
        tenant_id: TENANT,
        status: { in: ['draft', 'planned'] },
      },
      data: expect.objectContaining({ status: 'published' }),
    });
    expect(result).toEqual(expect.objectContaining({ status: 'published' }));
  });

  it('FR-003: a racing publish that loses the compare-and-set gets a conflict', async () => {
    prisma.university_exam_periods.findFirst.mockResolvedValue(draft);
    prisma.university_exam_periods.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.publish(context, ID)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('FR-003: refuses to publish a draft that has no registration window', async () => {
    prisma.university_exam_periods.findFirst.mockResolvedValue({
      ...draft,
      window_closes_at: null,
    });

    await expect(service.publish(context, ID)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.university_exam_periods.updateMany).not.toHaveBeenCalled();
  });

  it('FR-003: maps a second published version of the lineage to a typed conflict', async () => {
    prisma.university_exam_periods.findFirst.mockResolvedValue(draft);
    prisma.university_exam_periods.updateMany.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(service.publish(context, ID)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('FR-003: refuses to publish a period in another tenant as not found', async () => {
    prisma.university_exam_periods.findFirst.mockResolvedValue(null);

    await expect(service.publish(context, ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.university_exam_periods.findFirst).toHaveBeenCalledWith({
      where: { id: ID, tenant_id: TENANT },
    });
  });

  it('FR-003: supersedes a published version atomically with a new draft of the same lineage', async () => {
    const published = { ...draft, status: 'published' };
    prisma.university_exam_periods.findFirst.mockResolvedValue(published);
    tx.university_exam_periods.updateMany.mockResolvedValue({ count: 1 });
    tx.university_exam_periods.create.mockResolvedValue({
      id: 'new',
      status: 'draft',
    });

    await service.supersede(context, ID, {
      window_opens_at: '2026-05-02T00:00:00.000Z',
      window_closes_at: '2026-05-20T00:00:00.000Z',
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.university_exam_periods.updateMany).toHaveBeenCalledWith({
      where: { id: ID, tenant_id: TENANT, status: 'published' },
      data: expect.objectContaining({ status: 'superseded' }),
    });
    expect(tx.university_exam_periods.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        status: 'draft',
        version: 2,
        period_key: 'key-1',
        window_start_inclusive: true,
        window_end_inclusive: false,
      }),
    });
  });

  it('FR-003: refuses to supersede a draft (only published versions supersede)', async () => {
    prisma.university_exam_periods.findFirst.mockResolvedValue(draft);

    await expect(
      service.supersede(context, ID, {
        window_opens_at: '2026-05-02T00:00:00.000Z',
        window_closes_at: '2026-05-20T00:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003: cancels a published period and refuses to cancel a superseded one', async () => {
    prisma.university_exam_periods.findFirst
      .mockResolvedValueOnce({ ...draft, status: 'published' })
      .mockResolvedValueOnce({ ...draft, status: 'cancelled' });
    prisma.university_exam_periods.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.cancel(context, ID)).resolves.toEqual(
      expect.objectContaining({ status: 'cancelled' }),
    );

    prisma.university_exam_periods.findFirst.mockResolvedValue({
      ...draft,
      status: 'superseded',
    });
    await expect(service.cancel(context, ID)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});
