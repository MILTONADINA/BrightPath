import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';

const T = 'tenant-1';
const ME = 'user-1';

describe('SyncDeleteAuthzService', () => {
  let service: SyncDeleteAuthzService;
  let prisma: {
    attendance_records: { findFirst: jest.Mock };
    students: { findFirst: jest.Mock };
    classes: { findFirst: jest.Mock };
    clinic_visits: { findFirst: jest.Mock };
    grades: { findFirst: jest.Mock };
    security_rounds: { findFirst: jest.Mock };
    tenants: { findUnique: jest.Mock };
    hod_assignments: { findMany: jest.Mock };
    staff: { findFirst: jest.Mock };
    departments: { findMany: jest.Mock };
    trade_departments: { findMany: jest.Mock };
    staff_subject_assignments: { findMany: jest.Mock };
    staff_departments: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      attendance_records: { findFirst: jest.fn() },
      students: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      clinic_visits: { findFirst: jest.fn() },
      grades: { findFirst: jest.fn() },
      security_rounds: { findFirst: jest.fn() },
      // R76 HOD dept-guard tables (defaults: HOD heads dept-x, subject→dept-x).
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      hod_assignments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-x' }]),
      },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: {
        findMany: jest.fn().mockResolvedValue([{ staff_id: 'st-1' }]),
      },
      staff_departments: {
        findMany: jest.fn().mockResolvedValue([{ department_id: 'dept-x' }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncDeleteAuthzService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SyncDeleteAuthzService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── per-table role gate (mirrors the online REST DELETE @Roles) ─────────
  describe('per-table role gate', () => {
    it('rejects a teacher deleting a class (online DELETE is ADMIN-only)', async () => {
      await expect(
        service.assertCanDelete('classes', 'c1', T, ME, ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    });

    it('rejects a teacher deleting a student (online DELETE is ADMIN-only)', async () => {
      await expect(
        service.assertCanDelete('students', 's1', T, ME, ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a nurse deleting a clinic visit (NURSE may create not delete)', async () => {
      await expect(
        service.assertCanDelete('clinic_visits', 'v1', T, ME, ['nurse']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects a teacher deleting a security round', async () => {
      await expect(
        service.assertCanDelete('security_rounds', 'r1', T, ME, ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  // ── tenant scope (foreign-tenant id must not be deleted) ────────────────
  describe('tenant scoping', () => {
    it('throws NotFound for a foreign-tenant student (no row in tenant)', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.assertCanDelete('students', 'foreign', T, ME, ['admin']),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign', tenant_id: T },
        select: { id: true },
      });
    });

    it('throws NotFound for a foreign-tenant grade', async () => {
      prisma.grades.findFirst.mockResolvedValue(null);
      await expect(
        service.assertCanDelete('grades', 'foreign', T, ME, ['admin']),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('allows ADMIN to delete an in-tenant class', async () => {
      prisma.classes.findFirst.mockResolvedValue({ id: 'c1' });
      await expect(
        service.assertCanDelete('classes', 'c1', T, ME, ['admin']),
      ).resolves.toBeUndefined();
    });

    it('allows ADMIN/TEACHER to delete an in-tenant attendance record', async () => {
      prisma.attendance_records.findFirst.mockResolvedValue({ id: 'a1' });
      await expect(
        service.assertCanDelete('attendance_records', 'a1', T, ME, ['teacher']),
      ).resolves.toBeUndefined();
    });
  });

  // ── grades ownership (plain teacher only their own entries) ─────────────
  describe('grades ownership', () => {
    it('rejects a teacher deleting a grade entered by someone else', async () => {
      prisma.grades.findFirst.mockResolvedValue({ entered_by: 'other' });
      await expect(
        service.assertCanDelete('grades', 'g1', T, ME, ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a teacher to delete a grade they entered', async () => {
      prisma.grades.findFirst.mockResolvedValue({ entered_by: ME });
      await expect(
        service.assertCanDelete('grades', 'g1', T, ME, ['teacher']),
      ).resolves.toBeUndefined();
    });

    it('R15: a LIVE verified/published grade is LOCKED even for its owner (GRADE_LOCKED, mirrors online)', async () => {
      const { DomainException } = require('../common/errors/domain.exception');
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: ME,
        verified_at: new Date(),
        deleted_at: null,
      });
      await expect(
        service.assertCanDelete('grades', 'g1', T, ME, ['teacher']),
      ).rejects.toBeInstanceOf(DomainException);
    });

    it('R76: allows a dept-matching HOD to delete a grade in their department', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'other',
        subject_id: 'subj-x',
      });
      // Guard defaults: HOD heads dept-x, subject maps to dept-x → allowed.
      await expect(
        service.assertCanDelete('grades', 'g1', T, ME, ['hod']),
      ).resolves.toBeUndefined();
    });

    it('R76: FORBIDS a foreign-department HOD deleting a grade', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'other',
        subject_id: 'subj-hist',
      });
      prisma.staff_departments.findMany.mockResolvedValue([
        { department_id: 'dept-history' },
      ]);
      await expect(
        service.assertCanDelete('grades', 'g1', T, ME, ['hod']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('still allows ADMIN to delete any grade tenant-wide', async () => {
      prisma.grades.findFirst.mockResolvedValue({
        entered_by: 'other',
        subject_id: 'subj-x',
      });
      await expect(
        service.assertCanDelete('grades', 'g1', T, ME, ['admin']),
      ).resolves.toBeUndefined();
    });
  });

  // ── security_rounds ownership (plain SECURITY only their own) ───────────
  describe('security_rounds ownership', () => {
    it("rejects a security officer deleting another officer's round", async () => {
      prisma.security_rounds.findFirst.mockResolvedValue({
        officer_id: 'other',
      });
      await expect(
        service.assertCanDelete('security_rounds', 'r1', T, ME, ['security']),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('allows a security officer to delete their own round', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue({ officer_id: ME });
      await expect(
        service.assertCanDelete('security_rounds', 'r1', T, ME, ['security']),
      ).resolves.toBeUndefined();
    });

    it('allows ADMIN to delete any officer round', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue({
        officer_id: 'other',
      });
      await expect(
        service.assertCanDelete('security_rounds', 'r1', T, ME, ['admin']),
      ).resolves.toBeUndefined();
    });
  });
});
