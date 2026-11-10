import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { assertSubmissionGradable } from './assignments/assignment-grade-authz';
import {
  requestedGradeOrganization,
  updateGradeLevelWithFeeGuard,
} from './academic/grade-level-reparent.helper';
import {
  getAttendanceSession,
  listAttendanceSessions,
} from './attendance/attendance-session-read.helper';
import { idempotencyFingerprint } from './common/idempotency-fingerprint.helper';
import { assertProfileInTenant } from './counseling/counseling.helpers';
import {
  resolvePaymentStudentContext,
  resolvePaymentStudentId,
} from './financial/financial-payment-student.helper';
import {
  guardianCreateData,
  guardianStudentLinkWhere,
  guardianTargetStudentWhere,
  guardianUpdateData,
  requireGuardianScope,
} from './guardians/guardians-access.helper';
import {
  organizationSettingsSql,
  organizationSettingsWhere,
  requireItSupportScope,
  resolveTicketOrganization,
  ticketReadScopeWhere,
  updateTicketStatusAtomically,
} from './it-support/it-support-ticket-scope.helper';
import {
  assertCanRevokeDelegation,
  assertCanVerifyGrades,
  assertHeadsDepartment,
} from './hod/hod-headship';
import { PrismaService } from './prisma/prisma.service';
import {
  assertRubricSubmissionAccess,
  saveRubricScoreAtomic,
} from './grades/rubrics-scoring-write.helper';
import {
  assertDriverInTenant,
  assertRouteInTenant,
  assertStopInRouteTenant,
  assertStudentInTenant,
  assertVehicleInTenant,
} from './transport/transport-tenant-guards';

jest.mock('./finance/fee-catalog-lock.helper', () => ({
  withFeeCatalogLock: jest.fn(
    async (
      prisma: PrismaService,
      _tenantId: string,
      work: (tx: PrismaService) => Promise<unknown>,
    ) => work(prisma),
  ),
}));

jest.mock('./attendance/attendance-read-scope.helper', () => ({
  attendanceRecordReadWhere: jest.fn(async () => ({
    tenant_id: 'tenant-1',
  })),
}));

jest.mock('./assignments/assignment-grade-authz', () => ({
  assertSubmissionGradable: jest.fn(),
}));

const TENANT_WIDE_SCOPE = { tenantWide: true, organizationIds: [] };

function asPrisma(value: object): PrismaService {
  return value as PrismaService;
}

/** US-52.1 / FR-002: list reads take one snapshot (`now()` and a transaction). */
function snapshotPrisma(value: object): PrismaService {
  const fake: Record<string, unknown> = {
    ...value,
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(0) }]),
  };
  fake.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(fake));
  return fake as unknown as PrismaService;
}

function gradePrisma() {
  const prisma = {
    grade_levels: {
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    organizations: { findFirst: jest.fn() },
    fee_structures: { count: jest.fn() },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    async (work: (tx: PrismaService) => Promise<unknown>) =>
      work(asPrisma(prisma)),
  );
  return prisma;
}

function gradeUpdateArgs(requestedOrganization: string | null | undefined) {
  return {
    id: 'grade-1',
    tenantId: 'tenant-1',
    actorUserId: 'actor-1',
    requestedOrganization,
    data: { organization_id: requestedOrganization },
    scope: TENANT_WIDE_SCOPE,
  };
}

describe('masterpiece statement coverage closure', () => {
  describe('grade-level fee-catalog guard', () => {
    it('rejects an invalid Prisma set payload', () => {
      expect(() => requestedGradeOrganization({ set: 42 } as never)).toThrow(
        BadRequestException,
      );
    });

    it('fails closed when an ordinary update changes no row', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs(undefined),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('fails closed when an ordinary update cannot reload its row', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.updateMany.mockResolvedValue({ count: 1 });
      prisma.grade_levels.findFirst.mockResolvedValue(null);

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs(undefined),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects a reparent when the current grade no longer exists', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.findFirst.mockResolvedValue(null);

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs('school-b'),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects a reparent to a missing organization', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.findFirst.mockResolvedValue({
        id: 'grade-1',
        organization_id: 'school-a',
      });
      prisma.organizations.findFirst.mockResolvedValue(null);

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs('school-b'),
        ),
      ).rejects.toThrow('Organization not found');
    });

    it('audits and rejects a reparent with dependent fee structures', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.findFirst.mockResolvedValue({
        id: 'grade-1',
        organization_id: 'school-a',
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      prisma.fee_structures.count.mockResolvedValue(2);
      prisma.audit_logs.create.mockResolvedValue({ id: 'audit-1' });

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs('school-b'),
        ),
      ).rejects.toThrow(ConflictException);
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'grade_level.reparent_denied',
          changes: expect.objectContaining({
            fee_structure_dependants: 2,
          }),
        }),
      });
    });

    it('rejects a compare-and-swap race', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.findFirst.mockResolvedValue({
        id: 'grade-1',
        organization_id: 'school-a',
      });
      prisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      prisma.fee_structures.count.mockResolvedValue(0);
      prisma.grade_levels.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs('school-b'),
        ),
      ).rejects.toThrow(/changed concurrently/);
    });

    it('fails closed when a successful reparent cannot reload its row', async () => {
      const prisma = gradePrisma();
      prisma.grade_levels.findFirst
        .mockResolvedValueOnce({
          id: 'grade-1',
          organization_id: 'school-a',
        })
        .mockResolvedValueOnce(null);
      prisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      prisma.fee_structures.count.mockResolvedValue(0);
      prisma.grade_levels.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs('school-b'),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns the reloaded row after a guarded reparent', async () => {
      const prisma = gradePrisma();
      const row = { id: 'grade-1', organization_id: 'school-b' };
      prisma.grade_levels.findFirst
        .mockResolvedValueOnce({
          id: 'grade-1',
          organization_id: 'school-a',
        })
        .mockResolvedValueOnce(row);
      prisma.organizations.findFirst.mockResolvedValue({ id: 'school-b' });
      prisma.fee_structures.count.mockResolvedValue(0);
      prisma.grade_levels.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        updateGradeLevelWithFeeGuard(
          asPrisma(prisma),
          gradeUpdateArgs('school-b'),
        ),
      ).resolves.toBe(row);
    });
  });

  describe('stable idempotency fingerprints', () => {
    it.each([
      ['NaN', Number.NaN],
      ['positive infinity', Number.POSITIVE_INFINITY],
      ['negative infinity', Number.NEGATIVE_INFINITY],
      ['negative zero', -0],
      ['bigint', 9007199254740993n],
      ['symbol', Symbol('value')],
      ['function', () => 'value'],
      ['date', new Date('2026-08-27T00:00:00.000Z')],
      ['bytes', Buffer.from('BrightPath')],
    ])('fingerprints the %s representation', (_label, value) => {
      expect(idempotencyFingerprint('coverage', value)).toMatch(
        /^[a-f0-9]{64}$/,
      );
    });

    it('keeps special scalar identities distinct and deterministic', () => {
      const values = [
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        -0,
        0,
        9007199254740993n,
        Symbol('value'),
        () => 'value',
        new Date('2026-08-27T00:00:00.000Z'),
        Buffer.from('BrightPath'),
      ];
      const fingerprints = values.map((value) =>
        idempotencyFingerprint('coverage', value),
      );

      expect(new Set(fingerprints).size).toBe(values.length);
      expect(
        idempotencyFingerprint(
          'coverage',
          new Date('2026-08-27T00:00:00.000Z'),
        ),
      ).toBe(fingerprints[8]);
      expect(
        idempotencyFingerprint('coverage', Buffer.from('BrightPath')),
      ).toBe(fingerprints[9]);
    });

    it('rejects circular inputs', () => {
      const value: { self?: unknown } = {};
      value.self = value;

      expect(() => idempotencyFingerprint('coverage', value)).toThrow(
        /Circular idempotency input/,
      );
    });
  });

  describe('payment student provenance', () => {
    it('returns the immutable invoice student id through the compatibility wrapper', async () => {
      const prisma = asPrisma({ students: { findFirst: jest.fn() } });

      await expect(
        resolvePaymentStudentId(
          prisma,
          'tenant-1',
          { student_id: 'student-1', organization_id: 'school-a' },
          { student_id: 'forged-student' },
        ),
      ).resolves.toBe('student-1');
    });

    it('retains the legacy null organization only for an unguarded caller', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);

      await expect(
        resolvePaymentStudentContext(
          asPrisma({ students: { findFirst } }),
          'tenant-1',
          { student_id: 'student-1' },
          {},
        ),
      ).resolves.toEqual({ studentId: 'student-1', organizationId: null });
    });

    it('fails closed when a guarded invoice has no organization provenance', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);

      await expect(
        resolvePaymentStudentContext(
          asPrisma({ students: { findFirst } }),
          'tenant-1',
          { student_id: 'student-1' },
          {},
          TENANT_WIDE_SCOPE,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('requires a student id for a standalone payment', async () => {
      await expect(
        resolvePaymentStudentContext(
          asPrisma({ students: { findFirst: jest.fn() } }),
          'tenant-1',
          null,
          {},
        ),
      ).rejects.toThrow(/student_id is required/);
    });

    it('rejects a missing standalone-payment student', async () => {
      const findFirst = jest.fn().mockResolvedValue(null);

      await expect(
        resolvePaymentStudentContext(
          asPrisma({ students: { findFirst } }),
          'tenant-1',
          null,
          { student_id: 'student-1' },
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns tenant-checked standalone-payment provenance', async () => {
      const findFirst = jest.fn().mockResolvedValue({
        id: 'student-1',
        organization_id: 'school-a',
      });

      await expect(
        resolvePaymentStudentContext(
          asPrisma({ students: { findFirst } }),
          'tenant-1',
          null,
          { student_id: 'student-1' },
          TENANT_WIDE_SCOPE,
        ),
      ).resolves.toEqual({
        studentId: 'student-1',
        organizationId: 'school-a',
      });
    });
  });

  describe('attendance reads', () => {
    const record = {
      id: 'session-1',
      marked_by: 'marker-1',
      date: new Date('2026-08-27T00:00:00.000Z'),
      created_at: new Date('2026-08-27T01:00:00.000Z'),
      classes: { id: 'class-1', name: 'Form 1A' },
      attendance_entries: [{ status: 'present' }],
    };

    it('returns an empty page without querying marker profiles', async () => {
      const findMany = jest.fn().mockResolvedValue([]);
      const profileFindMany = jest.fn();

      await expect(
        listAttendanceSessions(
          snapshotPrisma({
            attendance_records: {
              findMany,
              count: jest.fn().mockResolvedValue(0),
            },
            profiles: { findMany: profileFindMany },
          }),
          'tenant-1',
          'actor-1',
          0,
          ['admin'],
        ),
      ).resolves.toMatchObject({ data: [], meta: { hasMore: false } });
      expect(profileFindMany).not.toHaveBeenCalled();
    });

    it('maps marker names for a bounded session page', async () => {
      const prisma = snapshotPrisma({
        attendance_records: {
          findMany: jest.fn().mockResolvedValue([record]),
          count: jest.fn().mockResolvedValue(1),
        },
        profiles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'marker-1', full_name: 'Amina Kamau' }]),
        },
      });

      const result = await listAttendanceSessions(
        prisma,
        'tenant-1',
        'actor-1',
        101,
        ['admin'],
      );

      expect(result.data[0]?.profiles.full_name).toBe('Amina Kamau');
    });

    it('rejects a missing directly requested session', async () => {
      const prisma = asPrisma({
        attendance_records: { findFirst: jest.fn().mockResolvedValue(null) },
        profiles: { findMany: jest.fn() },
      });

      await expect(
        getAttendanceSession(prisma, 'tenant-1', 'actor-1', 'missing', [
          'admin',
        ]),
      ).rejects.toThrow(NotFoundException);
    });

    it('maps the marker for a directly requested session', async () => {
      const prisma = asPrisma({
        attendance_records: {
          findFirst: jest.fn().mockResolvedValue(record),
        },
        profiles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'marker-1', full_name: 'Amina Kamau' }]),
        },
      });

      await expect(
        getAttendanceSession(prisma, 'tenant-1', 'actor-1', 'session-1', [
          'admin',
        ]),
      ).resolves.toEqual(expect.objectContaining({ id: 'session-1' }));
    });
  });

  describe('tenant ownership guards', () => {
    it('rejects every missing transport relationship', async () => {
      const prisma = asPrisma({
        transport_drivers: { findFirst: jest.fn().mockResolvedValue(null) },
        transport_vehicles: { findFirst: jest.fn().mockResolvedValue(null) },
        students: { findFirst: jest.fn().mockResolvedValue(null) },
        transport_routes: { findFirst: jest.fn().mockResolvedValue(null) },
        route_stops: { findFirst: jest.fn().mockResolvedValue(null) },
      });

      await expect(
        assertDriverInTenant(prisma, 'driver-1', 'tenant-1'),
      ).rejects.toThrow('Driver not found');
      await expect(
        assertVehicleInTenant(prisma, 'vehicle-1', 'tenant-1'),
      ).rejects.toThrow('Vehicle not found');
      await expect(
        assertStudentInTenant(prisma, 'student-1', 'tenant-1'),
      ).rejects.toThrow('Student not found');
      await expect(
        assertRouteInTenant(prisma, 'route-1', 'tenant-1'),
      ).rejects.toThrow('Route not found');
      await expect(
        assertStopInRouteTenant(prisma, 'stop-1', 'route-1', 'tenant-1'),
      ).rejects.toThrow('Route stop not found');
    });

    it('accepts a present counseling profile and rejects a missing one', async () => {
      const findFirst = jest
        .fn()
        .mockResolvedValueOnce({ id: 'profile-1' })
        .mockResolvedValueOnce(null);
      const prisma = asPrisma({ profiles: { findFirst } });

      await expect(
        assertProfileInTenant(prisma, 'tenant-1', undefined),
      ).resolves.toBeUndefined();
      await expect(
        assertProfileInTenant(prisma, 'tenant-1', 'profile-1'),
      ).resolves.toBeUndefined();
      await expect(
        assertProfileInTenant(prisma, 'tenant-1', 'missing'),
      ).rejects.toThrow('User not found');
    });
  });

  describe('guardian school scopes', () => {
    const schoolScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };

    it('requires a server-derived guardian scope', () => {
      expect(() => requireGuardianScope(undefined)).toThrow(
        /organization scope is required/,
      );
      expect(requireGuardianScope(schoolScope)).toBe(schoolScope);
    });

    it('builds school-scoped target and link predicates', () => {
      expect(guardianTargetStudentWhere('tenant-1', schoolScope)).toEqual({
        tenant_id: 'tenant-1',
        deleted_at: null,
        organization_id: { in: ['school-a'] },
      });
      expect(guardianStudentLinkWhere('tenant-1', schoolScope)).toEqual({
        tenant_id: 'tenant-1',
        students: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          organization_id: { in: ['school-a'] },
        },
      });
    });

    it('copies only allowlisted guardian create and update fields', () => {
      const create = guardianCreateData(
        {
          first_name: 'Amina',
          last_name: 'Kamau',
          phone_primary: '+254700000000',
          email: 'amina@example.test',
          sms_opt_in: true,
        } as never,
        'tenant-1',
      );
      const update = guardianUpdateData({
        first_name: 'Amara',
        email: null,
      } as never);

      expect(create).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-1',
          first_name: 'Amina',
          email: 'amina@example.test',
          sms_opt_in: true,
        }),
      );
      expect(update).toEqual(
        expect.objectContaining({ first_name: 'Amara', email: null }),
      );
      expect(update).not.toHaveProperty('phone_primary');
    });
  });

  describe('IT support school scopes', () => {
    const schoolScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };

    it('requires server-derived scope and fails closed for an empty school set', () => {
      expect(() => requireItSupportScope(undefined)).toThrow(
        /organization scope is required/,
      );
      expect(
        organizationSettingsWhere({ tenantWide: false, organizationIds: [] }),
      ).toEqual({ id: { in: [] } });
      expect(
        organizationSettingsSql({
          tenantWide: false,
          organizationIds: [],
        }).strings.join(' '),
      ).toContain('AND FALSE');
      expect(organizationSettingsSql(schoolScope).values).toContain('school-a');
    });

    it('rejects missing ticket actor context before a role read', async () => {
      const findMany = jest.fn();

      await expect(
        ticketReadScopeWhere(
          asPrisma({ user_roles: { findMany } }),
          '',
          'actor-1',
        ),
      ).rejects.toThrow(/actor context is required/);
      expect(findMany).not.toHaveBeenCalled();
    });

    it('resolves profile-owned, single-role, and ambiguous ticket organizations', async () => {
      const profileOwned = asPrisma({
        profiles: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ organization_id: 'school-profile' }),
        },
        user_roles: { findMany: jest.fn() },
      });
      await expect(
        resolveTicketOrganization(profileOwned, 'tenant-1', 'actor-1'),
      ).resolves.toBe('school-profile');

      const roles = jest
        .fn()
        .mockResolvedValueOnce([
          { role: 'teacher', organization_id: 'school-role' },
        ])
        .mockResolvedValueOnce([
          { role: 'teacher', organization_id: 'school-a' },
          { role: 'parent', organization_id: 'school-b' },
        ]);
      const roleOwned = asPrisma({
        profiles: { findFirst: jest.fn().mockResolvedValue(null) },
        user_roles: { findMany: roles },
      });
      await expect(
        resolveTicketOrganization(roleOwned, 'tenant-1', 'actor-1'),
      ).resolves.toBe('school-role');
      await expect(
        resolveTicketOrganization(roleOwned, 'tenant-1', 'actor-1'),
      ).resolves.toBeNull();
    });

    it('rejects a ticket mutation without tenant context', async () => {
      const queryRaw = jest.fn();

      await expect(
        updateTicketStatusAtomically(
          asPrisma({ $queryRaw: queryRaw }),
          'ticket-1',
          '',
          'open',
          schoolScope,
        ),
      ).rejects.toThrow('Tenant context required');
      expect(queryRaw).not.toHaveBeenCalled();
    });
  });

  describe('HOD fail-closed edges', () => {
    it('keeps unauthenticated compatibility calls as no-ops', async () => {
      const prisma = asPrisma({});

      await expect(
        assertHeadsDepartment(prisma, 'department-1', 'tenant-1'),
      ).resolves.toBeUndefined();
      await expect(
        assertCanRevokeDelegation(
          prisma,
          { delegator_id: null, department_id: null },
          'tenant-1',
        ),
      ).resolves.toBeUndefined();
      await expect(
        assertCanVerifyGrades(prisma, [], 'tenant-1', 'actor-1'),
      ).resolves.toEqual([]);
    });

    it('requires a route-authorizing row for a target department', async () => {
      const findFirst = jest.fn().mockResolvedValue({
        id: 'department-1',
        name: 'Science',
        organization_id: 'school-a',
        head_of_department_id: 'staff-1',
      });

      await expect(
        assertHeadsDepartment(
          asPrisma({ departments: { findFirst } }),
          'department-1',
          'tenant-1',
          'actor-1',
          ['hod'],
          [],
        ),
      ).rejects.toThrow(/No route-authorizing role row/);
    });

    it('rejects a partial grade inventory before any permission check', async () => {
      const findMany = jest.fn().mockResolvedValue([]);

      await expect(
        assertCanVerifyGrades(
          asPrisma({ grades: { findMany } }),
          ['grade-1'],
          'tenant-1',
          'actor-1',
          ['hod'],
          [{ role: 'hod', organization_id: 'school-a' }],
        ),
      ).rejects.toThrow('One or more grades were not found');
    });

    it('rejects grades without an owning subject department', async () => {
      const findMany = jest
        .fn()
        .mockResolvedValue([
          { id: 'grade-1', subjects: { department_id: null } },
        ]);

      await expect(
        assertCanVerifyGrades(
          asPrisma({ grades: { findMany } }),
          ['grade-1'],
          'tenant-1',
          'actor-1',
          ['hod'],
          [{ role: 'hod', organization_id: 'school-a' }],
        ),
      ).rejects.toThrow(/department you head/);
    });

    it('rejects an unscoped legacy delegation revoke', async () => {
      await expect(
        assertCanRevokeDelegation(
          asPrisma({}),
          { delegator_id: 'someone-else', department_id: null },
          'tenant-1',
          'actor-1',
          ['admin'],
          [{ role: 'admin', organization_id: 'school-a' }],
        ),
      ).rejects.toThrow('You cannot revoke this delegation');
    });
  });

  describe('rubric score defensive writes', () => {
    const dto = {
      criteria_id: 'criterion-1',
      points_awarded: 5,
    };
    const params = {
      submissionId: 'submission-1',
      tenantId: 'tenant-1',
      userId: 'actor-1',
      roles: ['teacher'],
      dto,
    };
    const gradable = jest.mocked(assertSubmissionGradable);

    beforeEach(() => {
      gradable.mockReset().mockResolvedValue(undefined);
    });

    it('fails closed when the HOD fallback cannot reload the submission', async () => {
      gradable
        .mockRejectedValueOnce(new ForbiddenException('not assigned'))
        .mockResolvedValueOnce(undefined);

      await expect(
        assertRubricSubmissionAccess(
          asPrisma({
            assignment_submissions: {
              findFirst: jest.fn().mockResolvedValue(null),
            },
          }),
          { ...params, roles: ['hod'] },
        ),
      ).rejects.toThrow('Submission not found');
    });

    it('rejects a missing rubric criterion', async () => {
      const prisma = asPrisma({
        rubric_criteria: { findFirst: jest.fn().mockResolvedValue(null) },
      });

      await expect(saveRubricScoreAtomic(prisma, params)).rejects.toThrow(
        'Rubric criterion not found',
      );
    });

    it('requires the selected level points to equal the awarded points', async () => {
      const prisma = asPrisma({
        rubric_criteria: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'criterion-1', max_points: 10 }),
        },
        rubric_levels: {
          findFirst: jest.fn().mockResolvedValue({ id: 'level-1', points: 4 }),
        },
      });

      await expect(
        saveRubricScoreAtomic(prisma, {
          ...params,
          dto: { ...dto, level_id: 'level-1' },
        }),
      ).rejects.toThrow(/must match the selected level/);
    });

    it('fails closed when the atomic upsert returns no row', async () => {
      const prisma = asPrisma({
        rubric_criteria: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'criterion-1', max_points: 10 }),
        },
        $queryRaw: jest.fn().mockResolvedValue([]),
      });

      await expect(saveRubricScoreAtomic(prisma, params)).rejects.toThrow(
        'Rubric score was not saved',
      );
    });
  });
});
