import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ClinicService } from './clinic.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';

const TENANT = 'tenant-1';
const USER = 'user-1';
const STUDENT = 'student-1';

describe('ClinicService', () => {
  let service: ClinicService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findFirst: jest.Mock };
    clinic_visits: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      clinic_visits: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'v1' }),
        update: jest.fn().mockResolvedValue({ id: 'v1' }),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [ClinicService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(ClinicService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = () => ({ student_id: STUDENT, complaint: 'headache' });

  describe('create', () => {
    it('derives tenant + attended_by from the caller and creates', async () => {
      await service.create(dto(), USER);
      const data = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        attended_by: USER,
        student_id: STUDENT,
        complaint: 'headache',
        status: 'observation',
        return_to_class: true,
      });
    });

    it('rejects when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.create(dto(), USER)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('rejects a student outside the caller tenant (cross-tenant guard)', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(service.create(dto(), USER)).rejects.toMatchObject({
        code: ErrorCode.AUTH_TENANT_MISMATCH,
      });
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('idempotent replay: updates an existing visit with the same id', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'fixed-id' });
      await service.create({ ...dto(), id: 'fixed-id' }, USER);
      expect(prisma.clinic_visits.update).toHaveBeenCalled();
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('idempotent replay: creates with the supplied id when new', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue(null);
      await service.create({ ...dto(), id: 'fixed-id' }, USER);
      const data = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect(data.id).toBe('fixed-id');
      expect(data.tenant_id).toBe(TENANT);
    });

    it('threads optional vitals through', async () => {
      await service.create(
        { ...dto(), temperature: 38.5, weight: 42, status: 'treated' },
        USER,
      );
      const data = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect(data.temperature).toBe(38.5);
      expect(data.weight).toBe(42);
      expect(data.status).toBe('treated');
    });
  });

  describe('list', () => {
    it('scopes to the tenant and paginates', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([{ id: 'v1' }]);
      prisma.clinic_visits.count.mockResolvedValue(1);
      const res = await service.list(USER, { page: 2, limit: 10 });
      expect(prisma.clinic_visits.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT },
          skip: 10,
          take: 10,
        }),
      );
      expect(res.meta).toEqual({ total: 1, page: 2, limit: 10 });
    });

    it('applies the student_id filter and default pagination', async () => {
      await service.list(USER, { student_id: STUDENT });
      expect(prisma.clinic_visits.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, student_id: STUDENT },
          skip: 0,
          take: 25,
        }),
      );
    });
  });

  describe('today', () => {
    it('returns the tenant visits from the start of today', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([{ id: 'v1' }]);
      const res = await service.today(USER);
      const arg = prisma.clinic_visits.findMany.mock.calls[0][0];
      expect(arg.where.tenant_id).toBe(TENANT);
      expect(arg.where.visit_date.gte).toBeInstanceOf(Date);
      expect(res).toEqual([{ id: 'v1' }]);
    });
  });

  describe('findOne', () => {
    it('returns a tenant-scoped visit', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'v1' });
      expect(await service.findOne('v1', USER)).toEqual({ id: 'v1' });
      expect(prisma.clinic_visits.findFirst).toHaveBeenCalledWith({
        where: { id: 'v1', tenant_id: TENANT },
      });
    });

    it('throws NotFound when the visit is not in the tenant', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue(null);
      await expect(service.findOne('v1', USER)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
