import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { WelfareRecordsService } from './welfare-records.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  WelfareCategory,
  WelfareSeverity,
} from './dto/create-welfare-record.dto';
import { WelfareStatus } from './dto/create-welfare-record.dto';

const TENANT = 't-1';

const row = (over: Record<string, unknown> = {}) => ({
  id: 'w-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  category: 'mental_health',
  severity: 'low',
  description: 'desc',
  status: 'open',
  reported_by: 'Counselor',
  reported_at: new Date('2026-06-04T10:00:00.000Z'),
  resolved_at: null,
  resolved_by: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('WelfareRecordsService', () => {
  let service: WelfareRecordsService;
  let prisma: {
    welfare_records: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    students: { findMany: jest.Mock; findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      welfare_records: {
        create: jest.fn().mockResolvedValue(row()),
        findMany: jest.fn().mockResolvedValue([row()]),
        findFirst: jest.fn().mockResolvedValue({ id: 'w-1' }),
        update: jest.fn().mockResolvedValue(row({ status: 'resolved' })),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'stu-1',
            first_name: 'Ada',
            last_name: 'Lovelace',
            admission_number: 'ADM-1',
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WelfareRecordsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(WelfareRecordsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('rejects a student outside the caller tenant (404, no insert)', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, {
          student_id: 'foreign-stu',
          category: WelfareCategory.MENTAL_HEALTH,
          severity: WelfareSeverity.LOW,
        }),
      ).rejects.toThrow('Student foreign-stu not found');
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'foreign-stu',
        tenant_id: TENANT,
        deleted_at: null,
      });
      expect(prisma.welfare_records.create).not.toHaveBeenCalled();
    });

    it('persists a tenant-scoped open case and joins the student', async () => {
      const res = await service.create(TENANT, {
        student_id: 'stu-1',
        category: WelfareCategory.MENTAL_HEALTH,
        severity: WelfareSeverity.LOW,
        description: 'd',
        reported_by: 'Counselor',
      });
      const data = prisma.welfare_records.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe(TENANT);
      expect(data.status).toBe('open');
      expect(data.reported_by).toBe('Counselor');
      expect(res.student?.admission_number).toBe('ADM-1');
    });

    it('defaults description to empty and reported_by to null', async () => {
      await service.create(TENANT, {
        student_id: 'stu-1',
        category: WelfareCategory.OTHER,
        severity: WelfareSeverity.HIGH,
      });
      const data = prisma.welfare_records.create.mock.calls[0][0].data;
      expect(data.description).toBe('');
      expect(data.reported_by).toBeNull();
    });
  });

  describe('findAll', () => {
    it('lists all tenant cases', async () => {
      await service.findAll(TENANT);
      expect(prisma.welfare_records.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
      });
    });

    it('filters by studentId when given', async () => {
      await service.findAll(TENANT, 'stu-1');
      expect(prisma.welfare_records.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        student_id: 'stu-1',
      });
    });

    it('returns a null student when none matches the join', async () => {
      prisma.students.findMany.mockResolvedValueOnce([]);
      const res = await service.findAll(TENANT);
      expect(res[0].student).toBeNull();
    });
  });

  describe('updateStatus', () => {
    it('stamps resolved_at + resolved_by when resolving', async () => {
      await service.updateStatus(TENANT, 'w-1', {
        status: WelfareStatus.RESOLVED,
        resolved_by: 'Head',
      });
      const data = prisma.welfare_records.update.mock.calls[0][0].data;
      expect(data.status).toBe('resolved');
      expect(data.resolved_at).toBeInstanceOf(Date);
      expect(data.resolved_by).toBe('Head');
    });

    it('clears resolution fields for a non-resolved status', async () => {
      await service.updateStatus(TENANT, 'w-1', {
        status: WelfareStatus.MONITORING,
      });
      const data = prisma.welfare_records.update.mock.calls[0][0].data;
      expect(data.status).toBe('monitoring');
      expect(data.resolved_at).toBeNull();
      expect(data.resolved_by).toBeNull();
    });

    it('throws NotFound when the case is absent', async () => {
      prisma.welfare_records.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.updateStatus(TENANT, 'w-x', { status: WelfareStatus.OPEN }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
