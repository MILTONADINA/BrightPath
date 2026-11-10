import { ConflictException, NotFoundException } from '@nestjs/common';
import { UniversityExamComponentsService } from './university-exam-components.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('FR-008 assessment components', () => {
  const TENANT = 'tenant-1';
  const PERIOD = '00000000-0000-0000-0000-0000000000a1';
  const OFFERING = '00000000-0000-0000-0000-0000000000a2';
  const INTENT = '00000000-0000-0000-0000-0000000000a3';
  const context = universityTestContext(TENANT, 'officer-1');
  const body = {
    exam_period_id: PERIOD,
    course_offering_id: OFFERING,
    component_key: 'paper-1',
    name: ' Paper 1 (written) ',
    intent_id: INTENT,
  };

  const prisma = {
    university_exam_components: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    university_exam_periods: { findFirst: jest.fn() },
    course_offerings: { findFirst: jest.fn() },
  };
  let service: UniversityExamComponentsService;

  beforeEach(() => {
    service = new UniversityExamComponentsService(
      prisma as unknown as PrismaService,
    );
    prisma.university_exam_components.findFirst.mockResolvedValue(null);
    prisma.university_exam_periods.findFirst.mockResolvedValue({ id: PERIOD });
    prisma.course_offerings.findFirst.mockResolvedValue({ id: OFFERING });
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-008: creates a component with a stable key under its course and period', async () => {
    prisma.university_exam_components.create.mockResolvedValue({ id: 'c1' });

    await expect(service.createComponent(context, body)).resolves.toEqual({
      id: 'c1',
    });
    expect(prisma.university_exam_components.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        exam_period_id: PERIOD,
        course_offering_id: OFFERING,
        component_key: 'paper-1',
        name: 'Paper 1 (written)',
        recorded_by: 'officer-1',
        intent_id: INTENT,
      },
    });
  });

  it('FR-008: a second component with the same key is a conflict, not a second row', async () => {
    prisma.university_exam_components.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(service.createComponent(context, body)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('FR-008: a replayed intent returns the original component', async () => {
    prisma.university_exam_components.findFirst.mockResolvedValue({
      id: 'c1',
      exam_period_id: PERIOD,
      course_offering_id: OFFERING,
      component_key: 'paper-1',
    });

    await expect(service.createComponent(context, body)).resolves.toEqual(
      expect.objectContaining({ id: 'c1' }),
    );
    expect(prisma.university_exam_components.create).not.toHaveBeenCalled();
  });

  it('FR-008: an intent reused for another component is refused', async () => {
    prisma.university_exam_components.findFirst.mockResolvedValue({
      id: 'c1',
      exam_period_id: PERIOD,
      course_offering_id: OFFERING,
      component_key: 'paper-9',
    });

    await expect(service.createComponent(context, body)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('FR-008: refuses a period or offering that is not in the tenant', async () => {
    prisma.university_exam_periods.findFirst.mockResolvedValue(null);

    await expect(service.createComponent(context, body)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(prisma.university_exam_components.create).not.toHaveBeenCalled();
  });

  it('FR-008: lists components for one period, tenant-scoped and capped at 100', async () => {
    prisma.university_exam_components.findMany.mockResolvedValue([]);

    await service.listComponents(context, PERIOD);
    expect(prisma.university_exam_components.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, exam_period_id: PERIOD },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  });
});
