import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  toDateOnly,
  toTime,
  fetchStudentNames,
  toSessionResponse,
  toWelfareResponse,
  assertSessionExists,
  assertStudentInTenant,
  assertStudentInSchoolScope,
  assertStaffInTenant,
  composeSession,
  SessionRow,
  WelfareRow,
} from './counseling.helpers';

const sessionRow = (over: Partial<SessionRow> = {}): SessionRow =>
  ({
    id: 's-1',
    tenant_id: 't-1',
    student_id: 'stu-1',
    counselor_id: 'c-1',
    session_type: 'academic',
    session_date: new Date('2026-06-04T00:00:00.000Z'),
    session_time: new Date('1970-01-01T14:30:00.000Z'),
    duration_minutes: 45,
    reason: 'Reason',
    notes: 'Notes',
    recommendations: 'Rec',
    follow_up_required: true,
    follow_up_date: new Date('2026-06-18T00:00:00.000Z'),
    status: 'scheduled',
    parent_notified: false,
    confidential: true,
    created_at: new Date('2026-06-04T10:00:00.000Z'),
    updated_at: new Date('2026-06-04T11:00:00.000Z'),
    ...over,
  }) as SessionRow;

const welfareRow = (over: Partial<WelfareRow> = {}): WelfareRow =>
  ({
    id: 'w-1',
    tenant_id: 't-1',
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
  }) as WelfareRow;

const student = {
  first_name: 'Ada',
  last_name: 'Lovelace',
  admission_number: 'ADM-1',
};

describe('counseling.helpers', () => {
  describe('toDateOnly / toTime', () => {
    it('truncates a full ISO to UTC midnight', () => {
      expect(toDateOnly('2026-06-04T14:30:00.000Z').toISOString()).toBe(
        '2026-06-04T00:00:00.000Z',
      );
    });

    it('parses HH:mm and HH:mm:ss', () => {
      expect(toTime('14:30').toISOString()).toBe('1970-01-01T14:30:00.000Z');
      expect(toTime('14:30:15').toISOString()).toBe('1970-01-01T14:30:15.000Z');
    });
  });

  describe('fetchStudentNames', () => {
    const prismaWith = (rows: unknown[]) =>
      ({
        students: { findMany: jest.fn().mockResolvedValue(rows) },
      }) as unknown as PrismaService;

    it('short-circuits on empty / falsy ids without a query', async () => {
      const prisma = prismaWith([]);
      const map = await fetchStudentNames(prisma, 't-1', ['', '']);
      expect(map.size).toBe(0);
      expect(prisma.students.findMany as jest.Mock).not.toHaveBeenCalled();
    });

    it('dedupes ids and maps rows by id', async () => {
      const prisma = prismaWith([{ id: 'stu-1', ...student }]);
      const map = await fetchStudentNames(prisma, 't-1', ['stu-1', 'stu-1']);
      expect(
        (prisma.students.findMany as jest.Mock).mock.calls[0][0].where.id.in,
      ).toEqual(['stu-1']);
      expect(map.get('stu-1')).toEqual(student);
    });
  });

  describe('toSessionResponse', () => {
    it('emits both vocabularies and the combined date', () => {
      const r = toSessionResponse(sessionRow(), student);
      expect(r.session_date).toBe('2026-06-04');
      expect(r.session_time).toBe('14:30:00');
      expect(r.date).toBe('2026-06-04T14:30:00Z');
      expect(r.type).toBe(r.session_type);
      expect(r.summary).toBe(r.reason);
      expect(r.is_confidential).toBe(r.confidential);
      expect(r.follow_up_date).toBe('2026-06-18');
      expect(r.student).toEqual(student);
    });

    it('handles null time / follow_up / timestamps / student', () => {
      const r = toSessionResponse(
        sessionRow({
          session_time: null,
          follow_up_date: null,
          created_at: null as unknown as Date,
          updated_at: null as unknown as Date,
        }),
        null,
      );
      expect(r.session_time).toBeNull();
      expect(r.date).toBe('2026-06-04T00:00:00Z');
      expect(r.follow_up_date).toBeNull();
      expect(r.created_at).toBeNull();
      expect(r.updated_at).toBeNull();
      expect(r.student).toBeNull();
    });
  });

  describe('toWelfareResponse', () => {
    it('maps a row with a student', () => {
      const r = toWelfareResponse(welfareRow(), student);
      expect(r.reported_at).toBe('2026-06-04T10:00:00.000Z');
      expect(r.resolved_at).toBeNull();
      expect(r.student).toEqual(student);
    });

    it('handles null timestamps and student', () => {
      const r = toWelfareResponse(
        welfareRow({
          reported_at: null as unknown as Date,
          created_at: null as unknown as Date,
          updated_at: null as unknown as Date,
          resolved_at: new Date('2026-06-05T00:00:00.000Z'),
        }),
        null,
      );
      expect(r.reported_at).toBeNull();
      expect(r.created_at).toBeNull();
      expect(r.updated_at).toBeNull();
      expect(r.resolved_at).toBe('2026-06-05T00:00:00.000Z');
      expect(r.student).toBeNull();
    });
  });

  describe('assertSessionExists', () => {
    it('passes when a row is found', async () => {
      const prisma = {
        counseling_sessions: {
          findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
        },
      } as unknown as PrismaService;
      await expect(
        assertSessionExists(prisma, 't-1', 's-1'),
      ).resolves.toBeUndefined();
    });

    it('throws NotFound when absent', async () => {
      const prisma = {
        counseling_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      await expect(
        assertSessionExists(prisma, 't-1', 's-x'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assertStudentInTenant', () => {
    it('passes when the student belongs to the tenant', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'stu-1' });
      const prisma = { students: { findFirst } } as unknown as PrismaService;
      await expect(
        assertStudentInTenant(prisma, 't-1', 'stu-1'),
      ).resolves.toBeUndefined();
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'stu-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
    });

    it('throws NotFound for a missing or cross-tenant student', async () => {
      const prisma = {
        students: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      await expect(
        assertStudentInTenant(prisma, 't-1', 'foreign'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('assertStudentInSchoolScope (INV-TENANCY-013, scope required)', () => {
    const scope = { tenantWide: false, organizationIds: ['school-1'] };

    it('sends tenant, soft-delete AND school predicates in one query', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'stu-1' });
      const prisma = { students: { findFirst } } as unknown as PrismaService;
      await expect(
        assertStudentInSchoolScope(prisma, 't-1', 'stu-1', scope),
      ).resolves.toBeUndefined();
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'stu-1',
        tenant_id: 't-1',
        deleted_at: null,
        organization_id: { in: ['school-1'] },
      });
    });

    it('a scope with no school matches nothing (fail closed)', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);
      const prisma = { students: { findFirst } } as unknown as PrismaService;
      await expect(
        assertStudentInSchoolScope(prisma, 't-1', 'stu-1', {
          tenantWide: false,
          organizationIds: [],
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(findFirst.mock.calls[0][0].where.organization_id).toEqual({
        in: [],
      });
    });
  });

  describe('assertStaffInTenant', () => {
    it('returns early without a query for a falsy id', async () => {
      const findFirst = jest.fn();
      const prisma = { staff: { findFirst } } as unknown as PrismaService;
      await expect(
        assertStaffInTenant(prisma, 't-1', null),
      ).resolves.toBeUndefined();
      await expect(
        assertStaffInTenant(prisma, 't-1', undefined),
      ).resolves.toBeUndefined();
      expect(findFirst).not.toHaveBeenCalled();
    });

    it('passes when the staff member belongs to the tenant', async () => {
      const findFirst = jest.fn().mockResolvedValue({ id: 'c-1' });
      const prisma = { staff: { findFirst } } as unknown as PrismaService;
      await expect(
        assertStaffInTenant(prisma, 't-1', 'c-1'),
      ).resolves.toBeUndefined();
      expect(findFirst.mock.calls[0][0].where).toEqual({
        id: 'c-1',
        tenant_id: 't-1',
        deleted_at: null,
      });
    });

    it('throws NotFound for a missing or cross-tenant staff id', async () => {
      const prisma = {
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService;
      await expect(
        assertStaffInTenant(prisma, 't-1', 'foreign'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('composeSession', () => {
    it('attaches the matching student to a single row', async () => {
      const prisma = {
        students: {
          findMany: jest.fn().mockResolvedValue([{ id: 'stu-1', ...student }]),
        },
      } as unknown as PrismaService;
      const r = await composeSession(prisma, sessionRow());
      expect(r.student).toEqual(student);
    });
  });
});
