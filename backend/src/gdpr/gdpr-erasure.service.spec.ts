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
describe('GdprErasureService', () => {
  let service: GdprErasureService;
  let prisma: any;

  const tenantId = 'tenant-uuid-456';

  const buildPrismaMock = () => {
    const mock: any = {
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'u1', full_name: 'Kid' }),
        update: jest.fn().mockResolvedValue({}),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 'student-99' }]),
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
      security_audit_events: { create: jest.fn().mockResolvedValue({}) },
    };
    // Interactive transaction: hand the callback the same table mocks as `tx`.
    mock.$transaction = jest.fn((arg: any) =>
      typeof arg === 'function' ? arg(mock) : Promise.resolve(arg),
    );
    return mock;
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

  it('anonymizes the students row itself (child + guardian PII) inside the erasure transaction', async () => {
    const result = await service.requestDataErasure('u1', 'GDPR', tenantId);

    expect(prisma.students.updateMany).toHaveBeenCalledTimes(1);
    const call = prisma.students.updateMany.mock.calls[0][0];

    // Scoped to the resolved student ids AND the tenant (service_role bypasses
    // RLS — this WHERE is the only isolation).
    expect(call.where).toEqual({
      id: { in: ['student-99'] },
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
    await service.requestDataErasure('u1', null, tenantId);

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
    prisma.students.updateMany.mockResolvedValue({ count: 2 });

    await service.requestDataErasure('u1', 'GDPR', tenantId);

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

    const result = await service.requestDataErasure('u1', null, tenantId);

    expect(prisma.students.updateMany).not.toHaveBeenCalled();
    expect(result.counts.studentsAnonymized).toBe(0);
  });

  it('rolls back and does NOT log completion when the students anonymization fails', async () => {
    prisma.students.updateMany.mockRejectedValue(new Error('db write failed'));

    await expect(
      service.requestDataErasure('u1', 'GDPR', tenantId),
    ).rejects.toThrow('db write failed');

    expect(prisma.security_audit_events.create).not.toHaveBeenCalled();
  });
});
