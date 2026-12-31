import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GdprService } from './gdpr.service';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import { PrismaService } from '../prisma/prisma.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';

// Follow-up 3 (FR-014): these export cases exercise completeness once every
// grade is published to the learner (no FIRST_SCHOOL_PORTAL_V1 grade is). The
// withholding itself is proved in gdpr-export-grades.FR-014.spec.ts.
jest.mock('../academic-publication/learner-grade-publication.helper', () => {
  const actual = jest.requireActual(
    '../academic-publication/learner-grade-publication.helper',
  );
  return {
    ...actual,
    learnerPublishedGradeKeys: jest.fn(
      (
        _db: unknown,
        _tenant: string,
        grades: Parameters<typeof actual.legacyGradeKey>[0][],
      ) => Promise.resolve(new Set(grades.map(actual.legacyGradeKey))),
    ),
  };
});

const APPROVED_CASE_ID = '00000000-0000-4000-8000-0000000000ca';
const CONSENT_ACTOR = {
  actorUserId: 'u1',
  organizationScope: { tenantWide: true, organizationIds: [] },
};

describe('GdprService', () => {
  let service: GdprService;
  let prisma: any;

  const mockTenantId = 'tenant-uuid-456';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GdprService,
        GdprConsentsService,
        GdprDataService,
        GdprErasureService,
        {
          provide: MedicalRecordsEncryptionService,
          useValue: {
            // Identity decrypt for tests — verifies the export path calls it
            // without needing a real ENCRYPTION_KEY.
            decryptRecord: jest.fn((r: Record<string, unknown>) => r),
            encryptRecord: jest.fn((r: Record<string, unknown>) => r),
          },
        },
        {
          provide: PrismaService,
          useValue: {
            tenant_settings: {
              findMany: jest.fn(),
              findFirst: jest.fn(),
              findUnique: jest.fn(),
              create: jest.fn(),
              update: jest.fn(),
              // R49: consent writes are now a version compare-and-set (updateMany).
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            profiles: {
              findUnique: jest.fn(),
              findFirst: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            // DEC-ERASURE: erasure executes only from an approved case.
            rights_cases: {
              findFirst: jest.fn().mockResolvedValue({
                organization_id: null,
                dedupe_key: 'not-the-subject-key',
                subject_ref: 'u1',
              }),
            },
            user_roles: {
              deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
              count: jest.fn().mockResolvedValue(0),
              findFirst: jest.fn().mockResolvedValue(null),
              findMany: jest.fn().mockResolvedValue([]),
            },
            // Feature 83 FR-013: the erasure reads the legal-hold register and
            // the identity rows a hold may name; here nobody is held.
            privacy_legal_holds: {
              findFirst: jest.fn().mockResolvedValue(null),
            },
            staff: { findMany: jest.fn().mockResolvedValue([]) },
            guardians: { findMany: jest.fn().mockResolvedValue([]) },
            user_sessions: {
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            auth_users: {
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            notification_preferences: {
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            user_accessibility_preferences: {
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            user_locale_preferences: {
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            // Erasure releases the same active memberships an ordinary
            // withdrawal does; the tenant row supplies the local calendar day.
            tenants: {
              findUnique: jest
                .fn()
                .mockResolvedValue({ timezone: 'Africa/Nairobi' }),
            },
            bed_allocations: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            transport_assignments: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            // Erasure delegates to the one canonical membership release, which
            // also closes clubs and house assignments.
            club_memberships: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            student_house_assignments: {
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            students: {
              findMany: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
              // Erasure now anonymizes the students row itself, not just its
              // child tables — the child-only version left name/DOB/national_id
              // and guardian contact details live after a "completed" erasure.
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            student_enrollments: {
              findMany: jest.fn(),
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            grades: {
              findMany: jest.fn(),
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            attendance_entries: {
              findMany: jest.fn(),
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            // Real medical PII table (encrypted at rest). The dead
            // `medical_records` table is no longer touched.
            student_medical_records: {
              findMany: jest.fn().mockResolvedValue([]),
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            // Additional clinical PII erased in the same tx (R55).
            clinic_visits: {
              findMany: jest.fn().mockResolvedValue([]),
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
              count: jest.fn().mockResolvedValue(0),
            },
            immunization_records: {
              deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            // Real per-student consent store revoked on erasure / included on export.
            parental_consents: {
              findMany: jest.fn().mockResolvedValue([]),
              updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            },
            notifications: {
              findMany: jest.fn(),
              deleteMany: jest.fn(),
            },
            // Feature 36 FR-003: the authority-generation bump is audited in-tx.
            audit_logs: { create: jest.fn().mockResolvedValue({}) },
            // C1: no completion is recorded yet for the approved case.
            security_audit_events: {
              create: jest.fn(),
              findFirst: jest.fn().mockResolvedValue(null),
              // FR-015: no completed erasure holds restricted copies.
              findMany: jest.fn().mockResolvedValue([]),
            },
            // Feature 36 FR-003: erasing roles bumps the principal's authority
            // generation in-tx (INSERT .. RETURNING generation); every other raw
            // read is the auth.users identity lock.
            $queryRaw: jest.fn((q: { sql: string }) =>
              Promise.resolve(
                q.sql.includes('authority_generations')
                  ? [{ generation: 1n }]
                  : q.sql.includes('access_grants')
                    ? []
                    : [{ id: 'u1' }],
              ),
            ),
            $executeRaw: jest.fn().mockResolvedValue(0),
            // R4-10: erasure now runs all PII writes inside a single
            // interactive transaction. Default mock invokes the callback with
            // the prisma mock itself so the same table mocks are used as `tx`.
            $transaction: jest.fn((arg: any) =>
              typeof arg === 'function' ? arg(prisma) : Promise.resolve(arg),
            ),
          },
        },
      ],
    }).compile();

    service = module.get<GdprService>(GdprService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('findConsentsByUser', () => {
    beforeEach(() =>
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' }),
    );
    it('should return consents scoped by tenant and user', async () => {
      prisma.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'c1',
          settings: {
            consent_type: 'data_processing',
            granted: true,
            granted_at: '2026-01-01',
            version: 1,
          },
        },
      ]);

      const result = await service.findConsentsByUser(
        'u1',
        mockTenantId,
        CONSENT_ACTOR,
      );

      expect(result).toHaveLength(1);
      expect(result[0].consent_type).toBe('data_processing');
      expect(prisma.tenant_settings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: mockTenantId }),
        }),
      );
    });
  });

  describe('upsertConsent', () => {
    beforeEach(() =>
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' }),
    );
    it('should create new consent when none exists', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue(null);
      prisma.tenant_settings.create.mockResolvedValue({ id: 'new' });

      await service.upsertConsent(
        'u1',
        'marketing',
        true,
        mockTenantId,
        CONSENT_ACTOR,
      );

      expect(prisma.tenant_settings.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: mockTenantId }),
        }),
      );
    });

    it('should update existing consent', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue({
        id: 'c1',
        settings: { version: 1 },
      });
      // R49: version compare-and-set write.
      await service.upsertConsent(
        'u1',
        'marketing',
        false,
        mockTenantId,
        CONSENT_ACTOR,
      );

      expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'c1' }),
        }),
      );
    });
  });

  describe('updateConsent', () => {
    it('should throw NotFoundException for invalid consent', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue(null);

      await expect(
        service.updateConsent('bad-id', true, mockTenantId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('requestDataExport', () => {
    it('should compile all user data and log audit event', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'u1',
        full_name: 'Test',
      });
      prisma.student_enrollments.findMany.mockResolvedValue([]);
      prisma.grades.findMany.mockResolvedValue([]);
      prisma.attendance_entries.findMany.mockResolvedValue([]);
      prisma.student_medical_records.findMany.mockResolvedValue([]);
      prisma.parental_consents.findMany.mockResolvedValue([]);
      prisma.notifications.findMany.mockResolvedValue([]);
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataExport(
        'u1',
        'json',
        mockTenantId,
      );

      expect(result.success).toBe(true);
      expect(result.data.profile).toBeTruthy();
      expect(prisma.security_audit_events.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            event_type: 'data_export_completed',
            tenant_id: mockTenantId,
          }),
        }),
      );
    });

    it('INV-TRUTH-004 does not cap identity rows before export fan-out', async () => {
      const studentRows = Array.from({ length: 1001 }, (_, index) => ({
        id: `student-${index}`,
      }));
      prisma.students.findMany.mockImplementation(
        ({ take }: { take?: number }) =>
          Promise.resolve(take ? studentRows.slice(0, take) : studentRows),
      );
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.student_enrollments.findMany.mockResolvedValue([]);
      prisma.grades.findMany.mockResolvedValue([]);
      prisma.attendance_entries.findMany.mockResolvedValue([]);
      prisma.student_medical_records.findMany.mockResolvedValue([]);
      prisma.parental_consents.findMany.mockResolvedValue([]);
      prisma.notifications.findMany.mockResolvedValue([]);
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      await service.requestDataExport('u1', 'json', mockTenantId);

      expect(prisma.students.findMany.mock.calls[0][0]).not.toHaveProperty(
        'take',
      );
      expect(
        prisma.grades.findMany.mock.calls[0][0].where.student_id.in,
      ).toContain('student-1000');
    });

    it('INV-TRUTH-004 exhausts every export category before reporting completion', async () => {
      const rows = Array.from({ length: 1001 }, (_, index) => ({
        id: `row-${String(index).padStart(4, '0')}`,
        settings: { granted: true },
      }));
      const paged = ({
        take,
        cursor,
        skip = 0,
      }: {
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const cursorIndex = cursor
          ? rows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(rows.slice(start, start + take));
      };

      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      for (const delegate of [
        prisma.student_enrollments,
        prisma.grades,
        prisma.attendance_entries,
        prisma.student_medical_records,
        prisma.notifications,
        prisma.tenant_settings,
        prisma.parental_consents,
      ]) {
        delegate.findMany.mockImplementation(paged);
      }
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataExport(
        'u1',
        'json',
        mockTenantId,
      );

      for (const category of [
        result.data.enrollments,
        result.data.grades,
        result.data.attendance,
        result.data.medicalRecords,
        result.data.notifications,
        result.data.consents,
        result.data.parentalConsents,
      ]) {
        expect(category).toHaveLength(1001);
      }
      for (const delegate of [
        prisma.student_enrollments,
        prisma.grades,
        prisma.attendance_entries,
        prisma.student_medical_records,
        prisma.notifications,
        prisma.tenant_settings,
        prisma.parental_consents,
      ]) {
        expect(delegate.findMany).toHaveBeenCalledTimes(2);
        expect(delegate.findMany.mock.calls[1][0]).toEqual(
          expect.objectContaining({ cursor: { id: 'row-0999' }, skip: 1 }),
        );
      }
    });
  });

  describe('requestDataErasure', () => {
    it('should anonymize profile and log audit trail', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'u1',
        full_name: 'Test',
      });
      prisma.profiles.update.mockResolvedValue({});
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 2 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 5 });
      prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 1 });
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataErasure(
        'u1',
        'GDPR request',
        mockTenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect(result.success).toBe(true);
      // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the receipt is tenant scope
      // and carries no field that restates the cross-tenant disable decision.
      expect(result.counts).not.toHaveProperty('profileAnonymized');
      expect(result.counts).not.toHaveProperty('scope');
      expect(prisma.profiles.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u1' },
          data: expect.objectContaining({
            status: 'disabled',
            consents: {},
          }),
        }),
      );
    });

    it('erases student-scoped data by students.id (resolved from profile), not the profile id', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.profiles.update.mockResolvedValue({});
      // 'u1' is the profile/auth id; the student row has a DIFFERENT id.
      prisma.students.findMany.mockResolvedValue([{ id: 'student-99' }]);
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 1 });
      prisma.grades.updateMany.mockResolvedValue({ count: 3 });
      prisma.attendance_entries.deleteMany.mockResolvedValue({ count: 4 });
      prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 1 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 0 });
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataErasure(
        'u1',
        null,
        mockTenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      // Medical must be keyed on students.id, never 'u1'. Grades and attendance
      // are retained by design (DEC-ERASURE) and must not be written at all.
      // Medical erasure deletes the encrypted student_medical_records rows.
      expect(prisma.student_medical_records.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: { in: ['student-99'] },
          }),
        }),
      );
      expect(prisma.grades.updateMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.deleteMany).not.toHaveBeenCalled();
      expect(result.retained).toEqual(['attendance', 'grades', 'financial']);
      expect(result.counts.medicalRecordsErased).toBe(1);
    });

    it('also erases clinic_visits + immunization_records (medical PII must not survive erasure)', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.students.findMany.mockResolvedValue([{ id: 'student-99' }]);
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 0 });
      prisma.grades.updateMany.mockResolvedValue({ count: 0 });
      prisma.attendance_entries.deleteMany.mockResolvedValue({ count: 0 });
      prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 0 });
      prisma.clinic_visits.deleteMany.mockResolvedValue({ count: 2 });
      prisma.immunization_records.deleteMany.mockResolvedValue({ count: 3 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 0 });
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataErasure(
        'u1',
        null,
        mockTenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect(prisma.clinic_visits.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: { in: ['student-99'] },
          }),
        }),
      );
      expect(prisma.immunization_records.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            student_id: { in: ['student-99'] },
          }),
        }),
      );
      expect(result.counts.clinicVisitsErased).toBe(2);
      expect(result.counts.immunizationRecordsErased).toBe(3);
    });
  });

  describe('requestDataErasure — atomic transaction (R4-10)', () => {
    // The whole erasure now runs inside ONE interactive $transaction so the
    // ~8 PII writes are all-or-nothing. tenant_settings consents are revoked
    // inside that same transaction (no longer a separate $transaction).
    it('revokes each consent setting inside the single erasure transaction', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.profiles.update.mockResolvedValue({});
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 0 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 0 });
      prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 0 });
      prisma.tenant_settings.findMany.mockResolvedValue([
        { id: 'c1', settings: { granted: true } },
        { id: 'c2', settings: { granted: true } },
      ]);
      prisma.tenant_settings.update.mockResolvedValue({});
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataErasure(
        'u1',
        'right-to-be-forgotten',
        mockTenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect((prisma as any).$transaction).toHaveBeenCalledTimes(1);
      // Each consent row is updated (granted=false) inside the transaction.
      expect(prisma.tenant_settings.update).toHaveBeenCalledTimes(2);
      expect(result.counts.consentsRevoked).toBe(2);
    });

    it('still opens the erasure transaction even when no consents exist', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.profiles.update.mockResolvedValue({});
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 0 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 0 });
      prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 0 });
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataErasure(
        'u1',
        null,
        mockTenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect((prisma as any).$transaction).toHaveBeenCalledTimes(1);
      expect(result.counts.consentsRevoked).toBe(0);
    });

    it('does NOT log "completed" and surfaces the error when a mid-flow PII write fails (rollback)', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.profiles.update.mockResolvedValue({});
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 0 });
      prisma.grades.updateMany.mockResolvedValue({ count: 0 });
      prisma.attendance_entries.deleteMany.mockResolvedValue({ count: 0 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 0 });
      // The encrypted medical PII delete fails partway through the erasure.
      prisma.student_medical_records.deleteMany.mockRejectedValue(
        new Error('db connection reset'),
      );
      prisma.tenant_settings.findMany.mockResolvedValue([]);
      prisma.security_audit_events.create.mockResolvedValue({});

      await expect(
        service.requestDataErasure(
          'u1',
          'gdpr',
          mockTenantId,
          undefined,
          APPROVED_CASE_ID,
        ),
      ).rejects.toThrow('db connection reset');

      // Critical regression guard: a partial erasure must never be recorded as
      // 'data_erasure_completed' — the completion log lives AFTER the commit.
      expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
    });
  });

  // ── Coverage: updateConsent, exportUserData notifications/consents, deleteUserData consents ──
  describe('updateConsent (lines 76-88)', () => {
    it('should throw if tenantId is empty', async () => {
      await expect(service.updateConsent('c1', true, '')).rejects.toThrow();
    });

    it('should throw if consent not found', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue(null);
      await expect(
        service.updateConsent('c1', true, 'tenant-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should update consent with granted=true', async () => {
      const subjectId = '20000000-0000-4000-8000-000000000001';
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' });
      prisma.tenant_settings.findFirst.mockResolvedValue({
        id: 'c1',
        setting_category: `user_consent_${subjectId}_marketing`,
        settings: { version: 1 },
      });
      prisma.tenant_settings.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.updateConsent('c1', true, mockTenantId, {
        ...CONSENT_ACTOR,
        actorUserId: subjectId,
      });
      // The response is the written consent: granted with a timestamp, the
      // version bumped from the one read (1 -> 2).
      expect(result).toEqual({
        id: 'c1',
        consent_type: '',
        granted: true,
        granted_at: expect.any(String),
        legal_basis: 'consent',
        version: 2,
      });
      expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'c1',
            tenant_id: mockTenantId,
            settings: { path: ['version'], equals: 1 },
          }),
        }),
      );
    });
  });

  describe('exportUserData — notifications and consents mapping (lines 156,164)', () => {
    it('should map notifications with correct fields', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        id: 'u1',
        full_name: 'Test',
        email: 'a@b.com',
        phone: '123',
        gender: 'M',
        status: 'active',
        created_at: new Date(),
      });
      prisma.student_enrollments.findMany.mockResolvedValue([]);
      prisma.grades.findMany.mockResolvedValue([]);
      prisma.attendance_entries.findMany.mockResolvedValue([]);
      prisma.student_medical_records.findMany.mockResolvedValue([]);
      prisma.parental_consents.findMany.mockResolvedValue([]);
      prisma.notifications.findMany.mockResolvedValue([
        {
          id: 'n1',
          subject: 'Test',
          body: 'Body',
          channel: 'push',
          status: 'sent',
          created_at: new Date(),
        },
      ]);
      prisma.tenant_settings.findMany.mockResolvedValue([
        { id: 'ts1', settings: { granted: true } },
      ]);
      prisma.security_audit_events.create.mockResolvedValue({});

      const result = await service.requestDataExport(
        'u1',
        'json',
        mockTenantId,
      );
      // The result should be the full export data object
      expect(result).toBeDefined();
      expect(prisma.security_audit_events.create).toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findConsentsByUser — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.findConsentsByUser, service, []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.tenant_settings.findMany).not.toHaveBeenCalled();
  });

  it('upsertConsent — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.upsertConsent, service, []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.tenant_settings.create).not.toHaveBeenCalled();
    expect(prisma.tenant_settings.updateMany).not.toHaveBeenCalled();
  });

  it('updateConsent — branch edge cases', async () => {
    await expect(
      Reflect.apply(service.updateConsent, service, []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.tenant_settings.findFirst).not.toHaveBeenCalled();
    expect(prisma.tenant_settings.updateMany).not.toHaveBeenCalled();
  });

  it('requestDataExport — branch edge cases', async () => {
    prisma.students.findMany.mockResolvedValue([]);
    prisma.profiles.findFirst.mockResolvedValue(null);
    for (const delegate of [
      prisma.student_enrollments,
      prisma.grades,
      prisma.attendance_entries,
      prisma.student_medical_records,
      prisma.parental_consents,
      prisma.notifications,
      prisma.tenant_settings,
    ]) {
      delegate.findMany.mockResolvedValue([]);
    }
    await expect(
      Reflect.apply(service.requestDataExport, service, []),
    ).resolves.toMatchObject({
      success: true,
      data: {
        profile: null,
        enrollments: [],
        grades: [],
        attendance: [],
        medicalRecords: [],
        notifications: [],
        consents: [],
        parentalConsents: [],
        restricted: [],
        format: undefined,
      },
    });
    expect(prisma.profiles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: undefined, tenant_id: undefined },
      }),
    );
  });

  it('recordConsent with null existing version (L95)', async () => {
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' });
    prisma.tenant_settings.findFirst.mockResolvedValue({
      id: 'consent-1',
      settings: { version: null },
    });
    await expect(
      service.upsertConsent('u1', 'marketing', true, 'tn1', CONSENT_ACTOR),
    ).resolves.toEqual({
      id: 'consent-1',
      consent_type: 'marketing',
      granted: true,
      granted_at: expect.any(String),
      legal_basis: 'consent',
      version: 1,
    });
    expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'consent-1',
        tenant_id: 'tn1',
        setting_category: 'user_consent_u1_marketing',
        settings: { path: ['version'], equals: 0 },
      },
      data: {
        settings: {
          consent_type: 'marketing',
          granted: true,
          granted_at: expect.any(String),
          legal_basis: 'consent',
          version: 1,
        },
        updated_at: expect.any(Date),
      },
    });
  });

  // ===== BRANCH: null data fields (?? fallbacks), granted=false, profile=null =====
  describe('gdpr — null field ?? fallbacks', () => {
    it('getConsentRecords handles null settings fields', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' });
      prisma.tenant_settings.findMany.mockResolvedValue([
        {
          id: 'ts1',
          settings: {
            consent_type: null,
            granted: null,
            granted_at: null,
            version: null,
          },
        },
        { id: 'ts2', settings: null },
      ]);
      const result = await service.findConsentsByUser(
        'u1',
        'tn1',
        CONSENT_ACTOR,
      );
      expect(result[0].consent_type).toBe('');
      expect(result[0].granted).toBe(false);
    });

    it('upsertConsent handles granted=false and null version', async () => {
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' });
      prisma.tenant_settings.findFirst.mockResolvedValue({
        id: 'ts1',
        settings: { version: null },
      });
      prisma.tenant_settings.update.mockResolvedValue({});
      await service.upsertConsent(
        'u1',
        'data_processing',
        false,
        'tn1',
        CONSENT_ACTOR,
      );
      expect(prisma.tenant_settings.updateMany).toHaveBeenCalledTimes(1);
    });

    it('eraseUserData handles null profile', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      prisma.students = {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      };
      prisma.student_enrollments = {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      };
      prisma.attendance_entries = {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      };
      prisma.grades = { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) };
      prisma.$executeRaw = jest.fn().mockResolvedValue(0);
      await expect(
        service.requestDataErasure(
          'u1',
          null,
          'tn1',
          undefined,
          APPROVED_CASE_ID,
        ),
      ).rejects.toThrow(new NotFoundException('User not found in this tenant'));
      // A subject absent from the tenant is never erased: no write ran.
      expect(prisma.students.updateMany).not.toHaveBeenCalled();
      expect(prisma.student_enrollments.updateMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.deleteMany).not.toHaveBeenCalled();
      expect(prisma.grades.deleteMany).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: updateConsent — null version, granted false (L94,L95)
  // eraseData — null reason (L299 arm=1)
  // ====================================================================
  describe('updateConsent — null version and granted=false', () => {
    it('should handle null version and granted=false (L94 granted_at null, L95 version ?? 0)', async () => {
      const subjectId = '20000000-0000-4000-8000-000000000001';
      const category = `user_consent_${subjectId}_marketing`;
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'role' });
      prisma.tenant_settings.findFirst.mockResolvedValue({
        id: 'c1',
        setting_category: category,
        settings: { version: null, granted: true },
      });
      prisma.tenant_settings.updateMany.mockResolvedValue({ count: 1 });

      await service.updateConsent('c1', false, mockTenantId, {
        ...CONSENT_ACTOR,
        actorUserId: subjectId,
      });

      // Read and compare-and-set write are both bound to the caller tenant;
      // a null version is read as 0, a withdrawal clears granted_at.
      expect(prisma.tenant_settings.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'c1',
          tenant_id: mockTenantId,
          setting_category: { startsWith: 'user_consent_' },
        },
      });
      expect(prisma.tenant_settings.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'c1',
          tenant_id: mockTenantId,
          setting_category: category,
          settings: { path: ['version'], equals: 0 },
        },
        data: {
          settings: {
            consent_type: '',
            legal_basis: 'consent',
            granted: false,
            granted_at: null,
            version: 1,
          },
          updated_at: expect.any(Date),
        },
      });
    });
  });

  // BRANCH: L299 arm=1 — reason ?? 'Not provided' when reason is null
  describe('requestDataErasure — null reason', () => {
    it('should use Not provided when reason is null', async () => {
      prisma.profiles.findFirst.mockResolvedValue({ id: 'u1' });
      prisma.profiles.update.mockResolvedValue({});
      prisma.student_enrollments.updateMany.mockResolvedValue({ count: 0 });
      prisma.student_medical_records.deleteMany.mockResolvedValue({ count: 0 });
      prisma.notifications.deleteMany.mockResolvedValue({ count: 0 });
      prisma.tenant_settings.findMany.mockResolvedValue([]); // no consents
      prisma.security_audit_events.create.mockResolvedValue({});
      const result = await service.requestDataErasure(
        'u1',
        null,
        't1',
        undefined,
        APPROVED_CASE_ID,
      );
      expect(result.success).toBe(true);
      expect(prisma.security_audit_events.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            description: expect.stringContaining('Not provided'),
          }),
        }),
      );
    });
  });
});
