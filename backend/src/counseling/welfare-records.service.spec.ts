import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { WelfareRecordsService } from './welfare-records.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  WelfareCategory,
  WelfareSeverity,
} from './dto/create-welfare-record.dto';
import { WelfareStatus } from './dto/create-welfare-record.dto';
import { scopeFromRoleRowsForCapabilities } from '../common/organization-scope.helper';
import { COUNSELING_ROLES } from './counseling.access';

const TENANT = 't-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
const SCHOOL_A_FROM_MIXED_ROLES = scopeFromRoleRowsForCapabilities(
  [
    { role: 'counselor', organization_id: 'school-a' },
    { role: 'student', organization_id: 'school-b' },
  ],
  COUNSELING_ROLES,
);

const sqlText = (query: Prisma.Sql) => query.strings.join(' ');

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
    $queryRaw: jest.Mock;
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
      $queryRaw: jest.fn().mockResolvedValue([row()]),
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
    it('fails closed when the controller omits route-authorizing scope', async () => {
      await expect(
        service.create(TENANT, undefined, {
          student_id: 'stu-1',
          category: WelfareCategory.OTHER,
          severity: WelfareSeverity.LOW,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('rejects a referenced student outside the authorizing school', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, SCHOOL_A_FROM_MIXED_ROLES, {
          student_id: 'student-school-b',
          category: WelfareCategory.OTHER,
          severity: WelfareSeverity.LOW,
        }),
      ).rejects.toThrow('Student student-school-b not found');
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'student-school-b',
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: ['school-a'] },
      });
      expect(prisma.welfare_records.create).not.toHaveBeenCalled();
    });

    it('rejects a student outside the caller tenant (404, no insert)', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, TENANT_WIDE, {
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
      const res = await service.create(TENANT, TENANT_WIDE, {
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
      await service.create(TENANT, TENANT_WIDE, {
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
    it('joins confidential welfare rows through the authorizing school only', async () => {
      await service.findAll(TENANT, SCHOOL_A_FROM_MIXED_ROLES, { limit: 100 });
      const query = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sqlText(query)).toContain('s.organization_id IN');
      expect(query.values).toContain('school-a');
      expect(query.values).not.toContain('school-b');
    });

    it('lists all tenant cases', async () => {
      await service.findAll(TENANT, TENANT_WIDE, { limit: 100 });
      expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).not.toContain(
        's.organization_id IN',
      );
    });

    it('filters by studentId when given', async () => {
      await service.findAll(TENANT, TENANT_WIDE, {
        limit: 100,
        studentId: 'stu-1',
      });
      expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).toContain(
        'wr.student_id =',
      );
      expect(prisma.$queryRaw.mock.calls[0][0].values).toContain('stu-1');
    });

    it('returns a null student when none matches the join', async () => {
      prisma.students.findMany.mockResolvedValueOnce([]);
      const res = await service.findAll(TENANT, TENANT_WIDE, { limit: 100 });
      expect(res.data[0].student).toBeNull();
    });

    it('returns authoritative page metadata and the older cursor row', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'w-100' }])
        .mockResolvedValueOnce([row({ id: 'w-101' })])
        .mockResolvedValueOnce([{ total: 101 }]);

      const res = await service.findAll(TENANT, TENANT_WIDE, {
        limit: 1,
        cursor: 'w-100',
      });

      expect(res.data[0].id).toBe('w-101');
      expect(res.meta).toEqual({
        total: 101,
        limit: 1,
        hasMore: false,
        nextCursor: null,
      });
    });
  });

  describe('updateStatus', () => {
    it('stamps resolved_at + resolved_by when resolving', async () => {
      await service.updateStatus(TENANT, 'w-1', {
        status: WelfareStatus.RESOLVED,
        resolved_by: 'Head',
      });
      const call = prisma.welfare_records.update.mock.calls[0][0];
      // The write itself is tenant-scoped, not keyed by the record id alone.
      expect(call.where).toEqual({ id: 'w-1', tenant_id: TENANT });
      const data = call.data;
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
