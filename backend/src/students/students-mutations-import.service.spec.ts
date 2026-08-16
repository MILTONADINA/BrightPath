import { StudentsMutationsService } from './students-mutations.service';

describe('StudentsMutationsService import options', () => {
  const create = jest.fn();
  const tx = { students: { create } };
  const prisma = {
    profiles: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ id: 'actor-tag', tenant_id: 'tenant-tag' }),
    },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'org-tag' }),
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
});
