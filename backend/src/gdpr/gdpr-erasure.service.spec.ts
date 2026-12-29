import { Test, TestingModule } from '@nestjs/testing';
import { GdprErasureService } from './gdpr-erasure.service';
import { PrismaService } from '../prisma/prisma.service';
import { ERASED_DATE_OF_BIRTH } from './gdpr-student-erasure.helper';

// Regression suite for the GDPR erasure flow. The specific hole guarded here:
// requestDataErasure resolved the subject's `students` rows only to use their
// ids as a filter for the CHILD tables and never wrote the students row itself,
// so after a 'data_erasure_completed' audit event the child's name/DOB/
// national_id/photo/notes and the guardian's name/phone/email were still
// readable from every student endpoint.
const APPROVED_CASE_ID = '00000000-0000-4000-8000-0000000000ca';

describe('GdprErasureService', () => {
  let service: GdprErasureService;
  let prisma: any;

  const tenantId = 'tenant-uuid-456';

  const buildPrismaMock = () => {
    const mock: any = {
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'u1', full_name: 'Kid' }),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user_sessions: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      auth_users: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      notification_preferences: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_accessibility_preferences: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_locale_preferences: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // DEC-ERASURE: erasure executes only from an approved case.
      rights_cases: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: null,
          dedupe_key: 'not-the-subject-key',
          subject_ref: 'u1',
        }),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 'student-99' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // The tenant row is read for its timezone: both membership releases stamp
      // a @db.Date calendar day, which is tenant-local, not UTC-now.
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      bed_allocations: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      transport_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // Erasure now DELEGATES to the one canonical membership release, so the
      // clubs, house-competition and boarding-HOUSE writes run here too. They
      // did not before, which is exactly how an erased subject kept a club
      // place and a house place no writer could clear.
      club_memberships: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      student_house_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      student_enrollments: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      grades: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      attendance_entries: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      student_medical_records: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      clinic_visits: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      immunization_records: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      notifications: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
      parental_consents: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      tenant_settings: {
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({}),
      },
      // Feature 36 FR-003: the authority-generation bump is audited in-tx.
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      security_audit_events: { create: jest.fn(), findFirst: jest.fn() },
      // Authority bump, auth identity lock, and empty canonical-grant reads.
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
    };
    // Interactive transaction: hand the callback the same table mocks as `tx`.
    mock.$transaction = jest.fn((arg: any) =>
      typeof arg === 'function' ? arg(mock) : Promise.resolve(arg),
    );
    return withNobodyHeld(mock);
  };

  beforeEach(async () => {
    prisma = buildPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GdprErasureService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<GdprErasureService>(GdprErasureService);
  });

  afterEach(() => jest.clearAllMocks());

  it('REGRESSION: refuses to erase a user who is not in the caller tenant', async () => {
    // The subject id comes from the request body and the route only authorizes
    // the CALLER. For a user with no roles anywhere, eraseIdentityAccess takes
    // the GLOBAL branch — profile anonymized, status disabled, auth sessions
    // destroyed — so any tenant admin could permanently destroy an account
    // belonging to nobody they administer.
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.profiles.findFirst.mockResolvedValue(null);

    await expect(
      service.requestDataErasure(
        'outsider-user',
        null,
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      ),
    ).rejects.toThrow('User not found in this tenant');

    // The membership check runs inside the same transaction as the writes so
    // authority cannot change between validation and erasure. Entering the
    // transaction is not itself a write; no mutation or completion audit may
    // occur when the subject is outside the tenant.
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.profiles.updateMany).not.toHaveBeenCalled();
    expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('anonymizes the students row itself (child + guardian PII) inside the erasure transaction', async () => {
    const result = await service.requestDataErasure(
      'u1',
      'GDPR',
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.students.updateMany).toHaveBeenCalledTimes(1);
    const call = prisma.students.updateMany.mock.calls[0][0];

    // Scoped to the resolved student ids AND the tenant (service_role bypasses
    // RLS — this WHERE is the only isolation).
    expect(call.where).toEqual({
      id: 'student-99',
      tenant_id: tenantId,
    });

    // NOT NULL columns overwritten, never nulled.
    expect(call.data.first_name).toBe('ERASED');
    expect(call.data.last_name).toEqual(expect.stringMatching(/^ERASED_/));
    expect(call.data.last_name.length).toBeLessThanOrEqual(100);
    expect(call.data.date_of_birth).toEqual(ERASED_DATE_OF_BIRTH);

    // Nullable child PII removed.
    for (const col of [
      'middle_name',
      'preferred_name',
      'national_id',
      'photo_url',
      'special_needs',
      'notes',
      'withdrawal_reason',
    ]) {
      expect(call.data[col]).toBeNull();
    }

    // Nullable guardian PII removed.
    for (const col of [
      'guardian_name',
      'guardian_email',
      'guardian_phone',
      'guardian_relationship',
    ]) {
      expect(call.data[col]).toBeNull();
    }

    // Tombstoned so every deleted_at-filtered read drops the row.
    expect(call.data.deleted_at).toBeInstanceOf(Date);
    expect(result.counts.studentsAnonymized).toBe(1);
  });

  it("writes current_status='withdrawn' — 'erased' violates the live chk_students_status CHECK", async () => {
    await service.requestDataErasure(
      'u1',
      null,
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    const permitted = [
      'active',
      'inactive',
      'graduated',
      'transferred',
      'suspended',
      'expelled',
      'withdrawn',
      'deceased',
    ];
    const { data } = prisma.students.updateMany.mock.calls[0][0];
    expect(data.current_status).toBe('withdrawn');
    expect(permitted).toContain(data.current_status);
  });

  it('reports the anonymized student count in the audit event so a partial erasure is visible', async () => {
    prisma.students.findMany.mockResolvedValue([{ id: 's1' }, { id: 's2' }]);
    prisma.students.updateMany.mockResolvedValue({ count: 1 });

    await service.requestDataErasure(
      'u1',
      'GDPR',
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          event_type: 'data_erasure_completed',
          tenant_id: tenantId,
          description: expect.stringContaining('Students anonymized: 2'),
        }),
      }),
    );
  });

  it('skips the students write when the subject has no student rows (e.g. staff profile)', async () => {
    prisma.students.findMany.mockResolvedValue([]);

    const result = await service.requestDataErasure(
      'u1',
      null,
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.students.updateMany).not.toHaveBeenCalled();
    expect(result.counts.studentsAnonymized).toBe(0);
  });

  it('rolls back and does NOT log completion when the students anonymization fails', async () => {
    prisma.students.updateMany.mockRejectedValue(new Error('db write failed'));

    await expect(
      service.requestDataErasure(
        'u1',
        'GDPR',
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      ),
    ).rejects.toThrow('db write failed');

    expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('preserves a shared profile and only revokes the selected tenant grant', async () => {
    prisma.user_roles.count.mockResolvedValueOnce(1);
    // First findFirst is the membership guard (subject belongs to this tenant);
    // the second is the survivor lookup that decides the reassigned tenant.
    prisma.user_roles.findFirst.mockResolvedValueOnce({ id: 'membership-tag' });
    prisma.user_roles.findFirst.mockResolvedValueOnce({
      tenant_id: 'surviving-tenant-tag',
      organization_id: 'surviving-school-tag',
    });

    const result = await service.requestDataErasure(
      'u1',
      'leave tenant',
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.user_roles.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'u1', tenant_id: tenantId },
    });
    expect(prisma.profiles.updateMany).toHaveBeenCalledWith({
      where: { id: 'u1', tenant_id: tenantId },
      data: expect.objectContaining({
        tenant_id: 'surviving-tenant-tag',
        organization_id: 'surviving-school-tag',
      }),
    });
    const profileData = prisma.profiles.updateMany.mock.calls[0][0].data;
    expect(profileData).not.toHaveProperty('full_name');
    expect(profileData).not.toHaveProperty('email');
    expect(prisma.auth_users.updateMany).not.toHaveBeenCalled();
    expect(prisma.notification_preferences.deleteMany).toHaveBeenCalledWith({
      where: { user_id: 'u1', tenant_id: tenantId },
    });
    expect(prisma.user_sessions.updateMany.mock.calls[0][0].where).toEqual({
      user_id: 'u1',
      tenant_id: tenantId,
      is_active: true,
    });
    // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): the receipt is tenant scope.
    expect(result.counts).not.toHaveProperty('scope');
    expect(result.counts).not.toHaveProperty('profileAnonymized');
  });

  it('globally disables the identity and every session after its last grant', async () => {
    const result = await service.requestDataErasure(
      'u1',
      'erase all',
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    // The tenant-scoped session write runs first and is what the receipt counts;
    // the all-tenant sweep is a second, uncounted statement.
    expect(prisma.user_sessions.updateMany.mock.calls[0][0].where).toEqual({
      user_id: 'u1',
      tenant_id: tenantId,
      is_active: true,
    });
    expect(prisma.user_sessions.updateMany.mock.calls[1][0].where).toEqual({
      user_id: 'u1',
      is_active: true,
    });
    const profileData = prisma.profiles.updateMany.mock.calls[0][0].data;
    expect(profileData.full_name).toMatch(/^ERASED_/);
    expect(profileData.email).toMatch(/@redacted\.invalid$/);
    expect(profileData.consents).toEqual({});
    expect(profileData.status).toBe('disabled');
    expect(prisma.auth_users.updateMany).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { banned_until: new Date('9999-12-31T23:59:59.000Z') },
    });
    expect(result.counts.rolesRevoked).toBe(1);
    expect(result.counts.sessionsRevoked).toBe(2);
    // Only the TENANT notification preferences are counted.
    expect(result.counts.preferencesCleared).toBe(1);
    expect(result.counts).not.toHaveProperty('scope');
    expect(result.counts).not.toHaveProperty('profileAnonymized');
  });

  it('answers with the same receipt whether or not a grant survives elsewhere', async () => {
    const erase = async (grantsElsewhere: number) => {
      prisma.user_roles.count.mockReset();
      prisma.user_roles.count.mockResolvedValue(grantsElsewhere);
      if (grantsElsewhere > 0) {
        prisma.user_roles.findFirst.mockResolvedValue({
          tenant_id: 'surviving-tenant-tag',
          organization_id: 'surviving-school-tag',
        });
      }
      return service.requestDataErasure(
        'u1',
        'erase',
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );
    };

    const survivor = await erase(1);
    const lastGrant = await erase(0);

    // Byte-identical receipt: no scope word, no anonymization flag, no count
    // that only the global branch produces.
    expect(JSON.stringify(survivor.counts)).toBe(
      JSON.stringify(lastGrant.counts),
    );
    expect(survivor.counts).toEqual(
      expect.objectContaining({ rolesRevoked: 1, sessionsRevoked: 2 }),
    );
  });

  it('revokes processing consent and appends legal-history withdrawals', async () => {
    prisma.$executeRaw
      .mockResolvedValueOnce(0) // ADR-012 F18 custody rows (this tenant's sessions, tenant-bound)
      .mockResolvedValueOnce(0) // transaction-local gdpr_erasure binding reason
      .mockResolvedValueOnce(0) // ADR-012 F18 custody rows (other tenants' sessions, tenant-bound)
      .mockResolvedValueOnce(0) // ADR-012 F18 custody rows (other tenants' sessions, tenant-less)
      .mockResolvedValueOnce(0) // auth.sessions deletion
      .mockResolvedValueOnce(1) // boarding_house_allocations vacate (canonical release)
      .mockResolvedValueOnce(0) // clinic visits with guarded history restricted
      .mockResolvedValueOnce(2) // active data-processing rows (this tenant)
      .mockResolvedValueOnce(1) // appended user_consents withdrawal (this tenant)
      .mockResolvedValueOnce(0) // other tenants' processing rows (uncounted)
      .mockResolvedValueOnce(0); // other tenants' consent history (uncounted)

    const result = await service.requestDataErasure(
      'u1',
      null,
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    // Ten effect statements plus the transaction-local reason: the F18 custody rows of both session passes
    // (the identity-wide pass writes one row per tenant scope), auth.sessions,
    // the boarding-HOUSE vacate, the clinic-visit restriction, and the consent
    // revocation twice — the counted tenant pass and, because this identity
    // has no grant left anywhere, the uncounted other-tenant pass (INV-TENANCY-001,
    // class IDENTITY_LIFECYCLE).
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(11);
    expect(prisma.$executeRaw.mock.calls[1][0].join('')).toContain(
      'app.tenant_bind_reason',
    );
    expect(prisma.$executeRaw.mock.calls[1][1]).toBe('gdpr_erasure');
    for (const index of [0, 2]) {
      const [arg] = prisma.$executeRaw.mock.calls[index];
      expect(String(arg.sql)).toContain('native_session_custody_events');
    }
    const [unscoped] = prisma.$executeRaw.mock.calls[3];
    expect(String(unscoped.sql)).toContain(
      'native_session_custody_unscoped_events',
    );
    const sql = prisma.$executeRaw.mock.calls
      .slice(7)
      .map(([arg]: any[]) => arg.strings.join(' '))
      .join('\n');
    expect(sql).toContain('UPDATE data_processing_consents');
    expect(sql).toContain('granted = false');
    expect(sql).toContain('INSERT INTO user_consents');
    expect(sql).toContain('false');
    expect(result.counts.consentsRevoked).toBe(3);
  });

  it('SEC-089 binds every erasure consent read and write to the tenant and the exact consent category', async () => {
    prisma.tenant_settings.findMany.mockResolvedValue([
      {
        id: 'consent-a',
        setting_category: 'user_consent_u1_marketing',
        settings: { granted: true },
      },
      {
        id: 'consent-b',
        setting_category: 'user_consent_u1_analytics',
        settings: { granted: true },
      },
    ]);

    await service.requestDataErasure(
      'u1',
      null,
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.tenant_settings.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          tenant_id: tenantId,
          setting_category: { startsWith: 'user_consent_u1_' },
        },
      }),
    );
    expect(prisma.tenant_settings.update).toHaveBeenCalledTimes(2);
    expect(prisma.tenant_settings.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: {
          id: 'consent-a',
          tenant_id: tenantId,
          setting_category: 'user_consent_u1_marketing',
        },
      }),
    );
    expect(prisma.tenant_settings.update).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: {
          id: 'consent-b',
          tenant_id: tenantId,
          setting_category: 'user_consent_u1_analytics',
        },
      }),
    );
  });

  it('INV-TRUTH-004 exhausts consent pages before logging erasure complete', async () => {
    const consents = Array.from({ length: 1001 }, (_, index) => ({
      id: `consent-${String(index).padStart(4, '0')}`,
      settings: { granted: true },
    }));
    prisma.tenant_settings.findMany.mockImplementation(
      ({
        take,
        cursor,
        skip = 0,
      }: {
        take: number;
        cursor?: { id: string };
        skip?: number;
      }) => {
        const cursorIndex = cursor
          ? consents.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(consents.slice(start, start + take));
      },
    );

    const result = await service.requestDataErasure(
      'u1',
      null,
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.tenant_settings.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.tenant_settings.findMany.mock.calls[1][0]).toEqual(
      expect.objectContaining({ cursor: { id: 'consent-0999' }, skip: 1 }),
    );
    expect(prisma.tenant_settings.update).toHaveBeenCalledTimes(1001);
    expect(result.counts.consentsRevoked).toBe(1001);
    expect(prisma.security_audit_events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          event_type: 'data_erasure_completed',
          description: expect.stringContaining('Consents revoked: 1001'),
        }),
      }),
    );
  });

  it('INV-TRUTH-004 does not cap subject rows before the erasure cascade', async () => {
    const studentRows = Array.from({ length: 1001 }, (_, index) => ({
      id: `student-${index}`,
    }));
    prisma.students.findMany.mockImplementation(({ take }: { take?: number }) =>
      Promise.resolve(take ? studentRows.slice(0, take) : studentRows),
    );

    const result = await service.requestDataErasure(
      'u1',
      null,
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );

    expect(prisma.students.findMany.mock.calls[0][0]).not.toHaveProperty(
      'take',
    );
    expect(prisma.students.updateMany).toHaveBeenCalledTimes(1001);
    expect(
      prisma.student_enrollments.updateMany.mock.calls[0][0].where.student_id
        .in,
    ).toContain('student-1000');
    expect(result.counts.studentsAnonymized).toBe(1001);
  });

  // Erasure tombstones the students row (current_status 'withdrawn',
  // deleted_at set) but bed_allocations and transport_assignments have no
  // deleted_at and no cascade on a soft delete, so the erased subject stayed in
  // their bed and on their route roster forever — blocking reallocation,
  // inflating boarding occupancy, and leaving the data subject present in the
  // very systems the erasure claimed to remove them from.
  describe('REGRESSION: releases active memberships', () => {
    it('vacates the boarding bed on the tenant-local calendar day', async () => {
      const result = await service.requestDataErasure(
        'u1',
        null,
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect(prisma.bed_allocations.updateMany).toHaveBeenCalledWith({
        where: {
          student_id: 'student-99',
          tenant_id: tenantId,
          status: 'occupied',
        },
        data: expect.objectContaining({ status: 'vacated' }),
      });
      const { data } = prisma.bed_allocations.updateMany.mock.calls[0][0];
      // deallocation_date is @db.Date — a calendar day, not the current instant.
      expect(data.deallocation_date).toBeInstanceOf(Date);
      expect(result.counts.bedsReleased).toBe(1);
    });

    it('deactivates the transport assignment', async () => {
      const result = await service.requestDataErasure(
        'u1',
        null,
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect(prisma.transport_assignments.updateMany).toHaveBeenCalledWith({
        where: {
          student_id: 'student-99',
          tenant_id: tenantId,
          is_active: true,
        },
        data: expect.objectContaining({ is_active: false }),
      });
      expect(result.counts.transportReleased).toBe(1);
    });

    it('scopes both releases by tenant — Prisma bypasses RLS', async () => {
      await service.requestDataErasure(
        'u1',
        null,
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );
      for (const call of [
        prisma.bed_allocations.updateMany.mock.calls[0][0],
        prisma.transport_assignments.updateMany.mock.calls[0][0],
      ]) {
        expect(call.where.tenant_id).toBe(tenantId);
      }
    });

    it('touches neither table when the subject has no student rows', async () => {
      prisma.students.findMany.mockResolvedValue([]);
      await service.requestDataErasure(
        'u1',
        null,
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );
      // The release is per-student now, so with no students the writes are not
      // issued at all — strictly better than the previous no-op `in: []`,
      // which was still noise in the audit trail of a staff-only profile.
      expect(prisma.bed_allocations.updateMany).not.toHaveBeenCalled();
      expect(prisma.transport_assignments.updateMany).not.toHaveBeenCalled();
      expect(prisma.club_memberships.updateMany).not.toHaveBeenCalled();
      expect(
        prisma.student_house_assignments.updateMany,
      ).not.toHaveBeenCalled();
    });

    /**
     * The erasure path kept its OWN copy of the membership list — beds and
     * transport only — and drifted from the withdrawal path. An erased data
     * subject stayed on the club roster, in the boarding house and on the
     * house-competition sheet, in the very systems the erasure claimed to
     * remove them from.
     */
    it('REGRESSION: also releases clubs, house assignments and the boarding house', async () => {
      await service.requestDataErasure(
        'u1',
        null,
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );

      expect(prisma.club_memberships.updateMany).toHaveBeenCalledWith({
        where: {
          student_id: 'student-99',
          tenant_id: tenantId,
          is_active: true,
        },
        data: expect.objectContaining({ is_active: false }),
      });
      expect(prisma.student_house_assignments.updateMany).toHaveBeenCalledWith({
        where: {
          student_id: 'student-99',
          tenant_id: tenantId,
          is_active: { not: false },
        },
        data: expect.objectContaining({ is_active: false }),
      });
      const rawSql = prisma.$executeRaw.mock.calls
        .map(([arg]: any[]) => (arg?.strings ?? []).join(' '))
        .join(' | ');
      expect(rawSql).toContain('boarding_house_allocations');
    });

    it('rolls the whole erasure back when a membership release fails', async () => {
      prisma.transport_assignments.updateMany.mockRejectedValue(
        new Error('deadlock'),
      );
      await expect(
        service.requestDataErasure(
          'u1',
          null,
          tenantId,
          undefined,
          APPROVED_CASE_ID,
        ),
      ).rejects.toThrow('deadlock');
      // The completion audit event must not be written for a partial erasure.
      expect(prisma.security_audit_events.create).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            event_type: 'data_erasure_completed',
          }),
        }),
      );
    });
  });

  // Declared here rather than in buildPrismaMock so the tests above keep the
  // line numbers the tenancy allowlist cites; jest runs every beforeEach of this
  // describe, in declaration order, before each of its tests.
  beforeEach(() => {
    prisma.clinic_visits.count = jest.fn().mockResolvedValue(0);
  });

  describe('clinical history with guarded versions or intents (owner decision 2026-11-28)', () => {
    const run = () =>
      service.requestDataErasure(
        'u1',
        'GDPR',
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );

    it('restricts guarded clinic visits before deleting only the unguarded rest', async () => {
      prisma.clinic_visits.deleteMany.mockResolvedValue({ count: 1 });
      prisma.clinic_visits.count.mockResolvedValue(2);
      const result = await run();

      // A tagged-template call: (strings, ...values).
      const restrict = prisma.$executeRaw.mock.calls.find(
        ([q]: any[]) =>
          Array.isArray(q) &&
          q.join('?').includes('UPDATE public.clinic_visits'),
      );
      expect(restrict).toBeDefined();
      const text = restrict[0].join('?');
      expect(text).toContain('SET restricted_at = ?, restriction_reason = ?');
      expect(text).toContain('cv.tenant_id = ?::uuid');
      expect(text).toContain('public.clinic_visit_intents');
      expect(text).toContain('public.clinic_visit_versions');
      expect(restrict.slice(1)).toEqual([
        expect.any(Date),
        'ERASURE_GUARDED_HISTORY',
        tenantId,
        ['student-99'],
      ]);
      // The delete reaches only visits the restriction did not mark, and runs
      // after it.
      expect(prisma.clinic_visits.deleteMany).toHaveBeenCalledWith({
        where: {
          student_id: { in: ['student-99'] },
          tenant_id: tenantId,
          restricted_at: null,
        },
      });
      expect(
        prisma.$executeRaw.mock.invocationCallOrder[
          prisma.$executeRaw.mock.calls.indexOf(restrict)
        ],
      ).toBeLessThan(
        prisma.clinic_visits.deleteMany.mock.invocationCallOrder[0],
      );
      expect(result.counts.clinicVisitsErased).toBe(1);
      expect(result.counts.clinicVisitsRestricted).toBe(2);
    });

    it('the outcome and the audit record name the restricted class and why, and never claim everything was deleted', async () => {
      prisma.clinic_visits.count.mockResolvedValue(2);
      const result = await run();

      expect(result.restricted).toEqual([
        {
          dataClass: 'clinical_history',
          records: 2,
          reason: expect.stringContaining('pending counsel (LB-08)'),
        },
      ]);
      expect(result.retained).toEqual(['attendance', 'grades', 'financial']);
      expect(result.message).toBe(
        'Data erasure completed with exceptions: some records were retained, ' +
          'and clinical history was kept under restriction, not deleted',
      );
      const audit = prisma.security_audit_events.create.mock.calls.find(
        ([arg]: any[]) => arg.data.event_type === 'data_erasure_completed',
      );
      const description: string = audit[0].data.description;
      expect(description).toContain(
        'Restricted (retained, not deleted): clinical_history 2 clinic visits',
      );
      expect(description).toContain(
        'Deletion is deferred pending counsel (LB-08)',
      );
      expect(description).toContain('Retained: attendance, grades, financial');
      expect(description).not.toMatch(/lawful/i);
    });

    it('with nothing restricted the outcome still reports the retained classes', async () => {
      const result = await run();
      expect(result.counts.clinicVisitsRestricted).toBe(0);
      expect(result.restricted[0].records).toBe(0);
      expect(result.message).toBe(
        'Data erasure completed with exceptions: some records were retained',
      );
    });
  });

  // Finding C1 (docs/evidence/gdpr-clinical-erasure-verification-20261128.md):
  // the recorded outcome of a fulfilled case, not a recount, is the truth.
  describe('a fulfilled case returns its recorded outcome (C1)', () => {
    const run = () =>
      service.requestDataErasure(
        'u1',
        'GDPR',
        tenantId,
        undefined,
        APPROVED_CASE_ID,
      );
    const recordedCounts = {
      studentsAnonymized: 1,
      enrollmentsSoftDeleted: 0,
      medicalRecordsErased: 0,
      clinicVisitsErased: 1,
      clinicVisitsRestricted: 2,
      immunizationRecordsErased: 0,
      bedsReleased: 0,
      transportReleased: 0,
      notificationsDeleted: 0,
      consentsRevoked: 0,
      rolesRevoked: 1,
      sessionsRevoked: 0,
      preferencesCleared: 0,
    };

    it('writes the completion row in the transaction, keyed by the case, with the counts', async () => {
      prisma.clinic_visits.count.mockResolvedValue(2);
      const result = await run();
      expect(prisma.security_audit_events.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: tenantId,
          user_id: 'u1',
          event_type: 'data_erasure_completed',
          metadata: { path: ['rights_case_id'], equals: APPROVED_CASE_ID },
        },
        select: { metadata: true },
        orderBy: { created_at: 'asc' },
      });
      expect(prisma.security_audit_events.create).toHaveBeenCalledTimes(1);
      expect(
        prisma.security_audit_events.create.mock.calls[0][0].data.metadata,
      ).toEqual({
        rights_case_id: APPROVED_CASE_ID,
        erasure_counts: result.counts,
      });
      // The case row is locked before the case is read.
      const lock = prisma.$queryRaw.mock.calls.find(([q]: any[]) =>
        String(q.sql).includes('FROM public.rights_cases'),
      );
      expect(String(lock[0].sql)).toContain('FOR UPDATE');
      expect(lock[0].values).toEqual([APPROVED_CASE_ID, tenantId]);
      expect(
        prisma.$queryRaw.mock.invocationCallOrder[
          prisma.$queryRaw.mock.calls.indexOf(lock)
        ],
      ).toBeLessThan(prisma.rights_cases.findFirst.mock.invocationCallOrder[0]);
    });

    it('a re-run returns the recorded outcome and erases, counts and writes nothing', async () => {
      prisma.security_audit_events.findFirst.mockResolvedValue({
        metadata: {
          rights_case_id: APPROVED_CASE_ID,
          erasure_counts: recordedCounts,
        },
      });
      const result = await run();
      expect(result.counts).toEqual(recordedCounts);
      expect(result.restricted[0].records).toBe(2);
      expect(result.message).toBe(
        'Data erasure completed with exceptions: some records were retained, ' +
          'and clinical history was kept under restriction, not deleted',
      );
      expect(prisma.students.findMany).not.toHaveBeenCalled();
      expect(prisma.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(prisma.clinic_visits.deleteMany).not.toHaveBeenCalled();
      expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
    });

    it.each([
      ['no metadata', null],
      ['no recorded counts', { rights_case_id: APPROVED_CASE_ID }],
      [
        'a counts array',
        { rights_case_id: APPROVED_CASE_ID, erasure_counts: [] },
      ],
      [
        'a negative count',
        {
          rights_case_id: APPROVED_CASE_ID,
          erasure_counts: { ...recordedCounts, clinicVisitsRestricted: -1 },
        },
      ],
      [
        'a missing count',
        {
          rights_case_id: APPROVED_CASE_ID,
          erasure_counts: { ...recordedCounts, rolesRevoked: undefined },
        },
      ],
      ['an array record', []],
    ])(
      'an unreadable record (%s) fails closed and is never replaced by a recount',
      async (_label, metadata) => {
        prisma.security_audit_events.findFirst.mockResolvedValue({ metadata });
        await expect(run()).rejects.toThrow(
          'The recorded erasure outcome is unreadable',
        );
        expect(prisma.students.findMany).not.toHaveBeenCalled();
        expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
      },
    );
  });

  // feature-30 FR-036: erasure pages every nomination in this one transaction,
  // so the client's 5 s default would roll a large set back on every retry.
  it('gives the erasure transaction a long timeout', async () => {
    await service.requestDataErasure(
      'u1',
      'GDPR',
      tenantId,
      undefined,
      APPROVED_CASE_ID,
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      timeout: 60_000,
    });
  });
});

// Declared here, hoisted, so no line above the allowlisted test names moves
// (scripts/tenancy-identity-lifecycle-allowlist.json cites them by line).
// Feature 83 FR-013: the erasure reads the legal-hold register and the identity
// rows a hold may name; in this suite nobody is held.
function withNobodyHeld(mock: any) {
  const none = () => jest.fn().mockResolvedValue([]);
  mock.privacy_legal_holds = { findFirst: jest.fn().mockResolvedValue(null) };
  mock.staff = { findMany: none() };
  mock.guardians = { findMany: none() };
  mock.user_roles.findMany = none();
  mock.clinic_visits.findMany = none();
  return mock;
}
