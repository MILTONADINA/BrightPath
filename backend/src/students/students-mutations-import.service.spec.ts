/**
 * PENDING-MIGRATION-COVERAGE: bulk_import_row_effects @ 20260904180000_durable_bulk_import_jobs.sql
 */
import { StudentsMutationsService } from './students-mutations.service';

/** Feature 36 FR-002: the creation sink reserves and commits a student seat in its transaction. */
function seatReservation() {
  const commit = jest.fn().mockResolvedValue(undefined);
  return {
    hold: jest.fn().mockResolvedValue({ reservationId: 'seat-1', commit }),
    commit,
  };
}

jest.mock('../entitlements/tenant-seat-quota.helper', () => ({
  assertTenantSeatAvailable: jest.fn().mockResolvedValue(undefined),
}));

describe('StudentsMutationsService import options [PENDING MIGRATION — NOT DEPLOYED: bulk_import_row_effects]', () => {
  const create = jest.fn();
  const findStudent = jest.fn();
  const findEffect = jest.fn();
  const createEffect = jest.fn();
  const tx = {
    students: { create, findFirst: findStudent },
    bulk_import_row_effects: { findUnique: findEffect, create: createEffect },
  };
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'actor-tag',
        tenant_id: 'tenant-tag',
        organization_id: 'org-tag',
      }),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'org-tag' }),
    },
    // Tenant-wide admin row: create keeps the profile's school (INV-TENANCY-002).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(async (work: (client: typeof tx) => unknown) =>
      work(tx),
    ),
  };
  const audit = { log: jest.fn() };
  const helpers = {
    attachGuardian: jest.fn(),
    attachMedicalRecord: jest.fn(),
    attachEnrollment: jest.fn(),
  };
  const consent = {
    getPolicy: jest.fn().mockResolvedValue({ enabled: false }),
    enforceAtCreation: jest.fn().mockReturnValue({ age: 14, isMinor: false }),
    recordConsent: jest.fn(),
  };
  const service = new StudentsMutationsService(
    prisma as never,
    audit as never,
    helpers as never,
    consent as never,
    seatReservation() as never,
  );
  const dto = {
    first_name: 'Import',
    last_name: 'Identity',
    admission_number: 'IMPORT-TAG',
    date_of_birth: '2012-03-04',
    gender: 'female',
    enrollment_date: '2026-08-17',
    medical_conditions: 'encrypted-helper-route-tag',
  } as never;

  beforeEach(() => {
    jest.clearAllMocks();
    create.mockResolvedValue({ id: 'student-created-tag' });
    findEffect.mockResolvedValue(null);
  });

  it('creates the linked profile and medical record in the canonical transaction', async () => {
    await service.create(dto, 'actor-tag', {
      profileId: 'profile-authoritative-tag',
      currentStatus: 'active',
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        profile_id: 'profile-authoritative-tag',
        date_of_birth: new Date('2012-03-04'),
        gender: 'female',
        current_status: 'active',
      }),
    });
    expect(helpers.attachMedicalRecord).toHaveBeenCalledWith(
      tx,
      'student-created-tag',
      expect.objectContaining({
        medical_conditions: 'encrypted-helper-route-tag',
      }),
      'tenant-tag',
    );
  });

  it('preserves an ordinary unlinked student create', async () => {
    await service.create(dto, 'actor-tag');

    const data = create.mock.calls[0][0].data;
    expect(data.profile_id).toBeNull();
    expect(data.current_status).toBeUndefined();
    expect(data.admission_number).toBe('IMPORT-TAG');
  });

  it('uses the caller organization and persists accepted identity fields', async () => {
    await service.create(
      {
        ...dto,
        organization_id: 'org-A-wrong-source-tag',
        nationality: 'ng',
        national_id: '  W007-NATIONAL-ID  ',
      } as never,
      'actor-tag',
    );

    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'actor-tag' },
      select: { tenant_id: true, organization_id: true },
    });
    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-tag', tenant_id: 'tenant-tag' },
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-tag',
        organization_id: 'org-tag',
        nationality: 'NG',
        national_id: 'W007-NATIONAL-ID',
      }),
    });
  });

  it('writes under the school of the authorizing role row, not the profile home school (students-5, INV-TENANCY-002)', async () => {
    // The actor's profile still points at school B, but its only role row is a
    // school-scoped admin row for school A: the student belongs to school A.
    prisma.profiles.findUnique.mockResolvedValueOnce({
      id: 'actor-tag',
      tenant_id: 'tenant-tag',
      organization_id: 'org-home-b-tag',
    });
    prisma.user_roles.findMany.mockResolvedValueOnce([
      { role: 'admin', organization_id: 'org-role-a-tag' },
    ]);

    await service.create(dto, 'actor-tag');

    expect(prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-role-a-tag', tenant_id: 'tenant-tag' },
      select: { id: true },
    });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-tag',
        organization_id: 'org-role-a-tag',
      }),
    });
  });

  it('preserves nationality and national ID through the bulk-create sink', async () => {
    const result = await service.bulkImport(
      [
        {
          ...dto,
          admission_number: 'W007-BULK-IDENTITY',
          nationality: 'ke',
          national_id: 'W007-BULK-NATIONAL-ID',
        },
      ],
      'tenant-tag',
      'actor-tag',
    );

    expect(result.successful).toBe(1);
    expect(result.failed).toBe(0);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organization_id: 'org-tag',
        nationality: 'KE',
        national_id: 'W007-BULK-NATIONAL-ID',
      }),
    });
  });

  it('commits the immutable import receipt with every dependent student effect', async () => {
    await service.create(dto, 'actor-tag', {
      organizationId: 'org-tag',
      bulkImportEffect: {
        tenantId: 'tenant-tag',
        organizationId: 'org-tag',
        jobId: 'job-tag',
        rowIndex: 4,
        sourceRow: 9,
        intentFingerprint: 'f'.repeat(64),
      },
    });

    expect(createEffect).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(createEffect.mock.invocationCallOrder[0]).toBeLessThan(
      create.mock.invocationCallOrder[0],
    );
    expect(helpers.attachGuardian).toHaveBeenCalledWith(
      tx,
      'student-created-tag',
      dto,
      'tenant-tag',
      'org-tag',
    );
    expect(helpers.attachMedicalRecord).toHaveBeenCalledWith(
      tx,
      'student-created-tag',
      dto,
      'tenant-tag',
    );
    expect(helpers.attachEnrollment).toHaveBeenCalledWith(
      tx,
      'student-created-tag',
      dto,
      'tenant-tag',
      'org-tag',
    );
  });

  it('replays only the receipt-owned student without duplicating dependent effects', async () => {
    findEffect.mockResolvedValue({
      tenant_id: 'tenant-tag',
      organization_id: 'org-tag',
      job_id: 'job-tag',
      row_index: 4,
      source_row: 9,
      entity_type: 'students',
      intent_fingerprint: 'f'.repeat(64),
      effect_id: 'student-created-tag',
    });
    findStudent.mockResolvedValue({ id: 'student-created-tag' });

    await expect(
      service.create(dto, 'actor-tag', {
        organizationId: 'org-tag',
        bulkImportEffect: {
          tenantId: 'tenant-tag',
          organizationId: 'org-tag',
          jobId: 'job-tag',
          rowIndex: 4,
          sourceRow: 9,
          intentFingerprint: 'f'.repeat(64),
        },
      }),
    ).resolves.toEqual({ id: 'student-created-tag' });

    expect(createEffect).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(helpers.attachGuardian).not.toHaveBeenCalled();
    expect(helpers.attachMedicalRecord).not.toHaveBeenCalled();
    expect(helpers.attachEnrollment).not.toHaveBeenCalled();
    expect(audit.log).not.toHaveBeenCalled();
  });
});
