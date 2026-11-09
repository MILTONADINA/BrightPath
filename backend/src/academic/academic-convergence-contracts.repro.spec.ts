import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { SubjectsController } from './subjects.controller';
import { SubjectsAdminController } from './subjects-admin.controller';
import { SubjectsWithdrawController } from './subjects-withdraw.controller';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { ReportCardsController } from './report-cards/report-cards.controller';
import { PrismaService } from '../prisma/prisma.service';

/*
 * Convergence repro for module academic: read and write contracts on by-id
 * routes. Each test is expected to FAIL on the current code.
 */

const TENANT = 'tenant-1';
const SUBJECT_ID = '33333333-3333-4333-8333-333333333333';
const ENROLLMENT_ID = '44444444-4444-4444-8444-444444444444';

describe('subject by-id read: missing or out-of-tenant is 404 (INV-TENANCY-013)', () => {
  const prisma = { subjects: { findFirst: jest.fn() } };

  async function build() {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsController],
      providers: [
        { provide: PrismaService, useValue: prisma },
        { provide: SubjectOptionGroupsService, useValue: {} },
      ],
    }).compile();
    return module.get(SubjectsController);
  }

  afterEach(() => jest.clearAllMocks());

  it('a subject id absent from the caller tenant rejects with 404, not 200 null', async () => {
    prisma.subjects.findFirst.mockResolvedValue(null);
    const controller = await build();
    const req = { user: { sub: 'u1', tenant_id: TENANT } } as never;
    await expect(controller.findOne(SUBJECT_ID, req)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('a tenant-less caller is refused, not answered with a 200 null body', async () => {
    const controller = await build();
    const req = { user: { sub: 'u1', tenant_id: null } } as never;
    await expect(controller.findOne(SUBJECT_ID, req)).rejects.toThrow();
  });
});

describe('subject PATCH on a missing id is 404 (Swagger contract)', () => {
  it('updating a subject that is not in the tenant returns 404, not 200 {count:0}', async () => {
    const prisma = {
      subjects: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      courses: { findFirst: jest.fn().mockResolvedValue(null) },
      organizations: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsAdminController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    const controller = module.get(SubjectsAdminController);
    const req = {
      user: { sub: 'u1', tenant_id: TENANT },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as never;
    await expect(
      controller.update(SUBJECT_ID, req, { name: 'Maths' } as never),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('withdraw route maps a concurrent delete to 404 (INV-TENANCY-001 race facet)', () => {
  it('a row deleted between the tenant-checked read and the update returns 404', async () => {
    const prisma = {
      student_course_enrollments: {
        findFirst: jest.fn().mockResolvedValue({
          id: ENROLLMENT_ID,
          students: { organization_id: 'school-a' },
        }),
        update: jest.fn().mockRejectedValue(
          new Prisma.PrismaClientKnownRequestError(
            'Record to update not found.',
            {
              code: 'P2025',
              clientVersion: 'test',
            },
          ),
        ),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsWithdrawController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();
    const controller = module.get(SubjectsWithdrawController);
    const req = { user: { sub: 'u1', tenant_id: TENANT } } as never;
    await expect(
      controller.withdraw(req, ENROLLMENT_ID, {} as never),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('bulk report-card enqueue is throttled like the single route (INV-CONC-002)', () => {
  it('positive control: the single-card route carries the long-window throttle', () => {
    const handler = ReportCardsController.prototype.generateReportCard;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
  });

  it('the bulk route that enqueues a job carries the same throttle', () => {
    const handler = ReportCardsController.prototype.generateBulkReportCards;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(10);
  });
});
