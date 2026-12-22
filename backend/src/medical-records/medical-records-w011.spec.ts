import { UnprocessableEntityException } from '@nestjs/common';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import { MedicalRecordsService } from './medical-records.service';
import {
  MEDICAL_PROTECTED_FIELDS,
  migrateMedicalEncryptionEnvelopes,
} from './medical-records-crypto.helper';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from './student-medical-record-applied.select';

const encryption = {
  encrypt: jest.fn((value: string) => `cipher(${value})`),
  decrypt: jest.fn((value: string) => {
    if (!value.startsWith('cipher(') || !value.endsWith(')')) {
      throw new Error('authentication failed');
    }
    return value.slice(7, -1);
  }),
};

const medicalInput = {
  student_id: '10000000-0000-4000-8000-000000000011',
  tenant_id: '20000000-0000-4000-8000-000000000011',
  blood_group: 'O+-W011',
  genotype: 'AA-W011',
  known_allergies: 'allergy-W011',
  current_medications: 'medicine-W011',
  medical_conditions: 'condition-W011',
  disabilities: 'disability-W011',
  immunization_status: { vaccine: 'MMR-W011', complete: false },
  insurance_provider: 'provider-W011',
  insurance_policy_number: 'policy-W011',
  emergency_medical_contact: 'contact-W011',
  special_dietary_requirements: 'diet-W011',
};
const tenantWideScope = { tenantWide: true, organizationIds: [] };

function createPrisma() {
  const prisma: any = {
    students: {
      findFirst: jest.fn().mockResolvedValue({ id: 'student-W011' }),
    },
    student_medical_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(({ data }) =>
        Promise.resolve({ id: 'record-W011', ...data }),
      ),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'student-W011' }]),
  };
  prisma.$transaction = jest.fn((run) => run(prisma));
  return prisma;
}

describe('W011 medical encryption and erasure boundary', () => {
  beforeEach(() => jest.clearAllMocks());

  it('encrypts the complete non-vacuous PHI field set with typed envelopes', async () => {
    const prisma = createPrisma();
    const service = new MedicalRecordsEncryptionService(
      prisma,
      encryption as never,
    );

    const response = await service.create(
      medicalInput as never,
      tenantWideScope,
    );
    const stored = prisma.student_medical_records.create.mock.calls[0][0].data;

    expect(MEDICAL_PROTECTED_FIELDS.length).toBe(11);
    expect(MEDICAL_PROTECTED_FIELDS).toEqual(
      expect.arrayContaining([
        'medical_conditions',
        'disabilities',
        'immunization_status',
        'insurance_provider',
        'emergency_medical_contact',
        'special_dietary_requirements',
      ]),
    );
    for (const field of MEDICAL_PROTECTED_FIELDS) {
      expect(String(stored[field])).toMatch(/^bpenc:v1:[sj]:cipher\(/);
      expect(String(stored[field])).not.toBe(
        String((medicalInput as any)[field]),
      );
    }
    expect(stored).not.toHaveProperty('encryption_version');
    expect(
      prisma.student_medical_records.create.mock.calls[0][0].select,
    ).toEqual(STUDENT_MEDICAL_RECORD_APPLIED_SELECT);
    expect(response).toMatchObject({
      blood_group: 'O+-W011',
      medical_conditions: 'condition-W011',
      insurance_provider: 'provider-W011',
      emergency_medical_contact: 'contact-W011',
      immunization_status: { vaccine: 'MMR-W011', complete: false },
    });
  });

  it('locks and rechecks the active tenant student before the medical insert', async () => {
    const prisma = createPrisma();
    const service = new MedicalRecordsEncryptionService(
      prisma,
      encryption as never,
    );

    await service.create(medicalInput as never, tenantWideScope);

    const sql = prisma.$queryRaw.mock.calls[0][0].strings.join('');
    expect(sql).toContain('deleted_at IS NULL');
    expect(sql).toContain('tenant_id =');
    expect(sql).toContain('FOR UPDATE');
    expect(prisma.student_medical_records.create).toHaveBeenCalledTimes(1);
  });

  it('rejects creation when erasure wins while the create waits for the student lock', async () => {
    const prisma = createPrisma();
    let releaseLock!: (rows: unknown[]) => void;
    prisma.$queryRaw.mockReturnValue(
      new Promise((resolve) => {
        releaseLock = resolve;
      }),
    );
    const service = new MedicalRecordsEncryptionService(
      prisma,
      encryption as never,
    );

    const pending = service.create(medicalInput as never, tenantWideScope);
    await Promise.resolve();
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    releaseLock([]);

    await expect(pending).rejects.toThrow('not found in this tenant');
    expect(prisma.student_medical_records.create).not.toHaveBeenCalled();
  });

  it('fails closed with a distinct integrity response for marked ciphertext', () => {
    const service = new MedicalRecordsEncryptionService(
      {} as never,
      encryption as never,
    );

    expect(() =>
      service.decryptRecord({ blood_group: 'bpenc:v1:s:tampered-W011' }),
    ).toThrow(UnprocessableEntityException);
    try {
      service.decryptRecord({ blood_group: 'bpenc:v1:s:tampered-W011' });
    } catch (error) {
      expect(
        (error as UnprocessableEntityException).getResponse(),
      ).toMatchObject({
        code: 'MEDICAL_DATA_INTEGRITY_ERROR',
      });
    }
  });

  it('preserves explicitly marked legacy plaintext and authenticated legacy ciphertext', () => {
    const service = new MedicalRecordsEncryptionService(
      {} as never,
      encryption as never,
    );

    expect(
      service.decryptRecord({
        medical_conditions: 'bpplain:v0:s:legacy-condition-W011',
        immunization_status: 'bpplain:v0:j:{"vaccine":"legacy-vaccine-W011"}',
        blood_group: 'cipher(legacy-blood-W011)',
      }),
    ).toMatchObject({
      medical_conditions: 'legacy-condition-W011',
      immunization_status: { vaccine: 'legacy-vaccine-W011' },
      blood_group: 'legacy-blood-W011',
    });
  });

  it('never mistakes unmarked plaintext for authenticated clinical data', () => {
    const service = new MedicalRecordsEncryptionService(
      {} as never,
      encryption as never,
    );
    expect(() =>
      service.decryptRecord({ medical_conditions: 'ambiguous-W011' }),
    ).toThrow(UnprocessableEntityException);
  });

  it('decrypts the stored update before returning the write response', async () => {
    const prisma: any = {
      student_medical_records: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: medicalInput.student_id,
          tenant_id: medicalInput.tenant_id,
          medical_conditions: 'bpenc:v1:s:cipher(updated-condition-W011)',
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    prisma.$transaction = jest.fn((run) => run(prisma));
    const cryptoService = new MedicalRecordsEncryptionService(
      prisma,
      encryption as never,
    );
    const service = new MedicalRecordsService(
      prisma,
      encryption as never,
      cryptoService,
    );

    const response = await service.update(
      medicalInput.student_id,
      medicalInput.tenant_id,
      { medical_conditions: 'updated-condition-W011' },
      tenantWideScope,
    );

    expect(
      prisma.student_medical_records.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      medical_conditions: 'bpenc:v1:s:cipher(updated-condition-W011)',
    });
    expect(response.medical_conditions).toBe('updated-condition-W011');
  });

  it('backfills version-zero plaintext and legacy ciphertext before readiness', async () => {
    const prisma: any = {
      student_medical_records: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'legacy-row-W011',
              tenant_id: 'tenant-of-row-W011',
              encryption_version: 0,
              blood_group: 'bplegacy:v0:s:cipher(B+-W011)',
              medical_conditions: 'bpplain:v0:s:legacy-condition-W011',
              immunization_status: 'bpplain:v0:j:{"vaccine":"legacy-MMR-W011"}',
            },
          ])
          .mockResolvedValueOnce([]),
        update: jest.fn().mockResolvedValue({ id: 'legacy-row-W011' }),
      },
    };

    await migrateMedicalEncryptionEnvelopes(prisma, encryption as never);

    // The cross-tenant sweep pins each write to the tenant of the row it read.
    expect(
      prisma.student_medical_records.update.mock.calls[0][0].where,
    ).toEqual({ id: 'legacy-row-W011', tenant_id: 'tenant-of-row-W011' });
    const data = prisma.student_medical_records.update.mock.calls[0][0].data;
    expect(data.blood_group).toBe('bpenc:v1:s:cipher(B+-W011)');
    expect(data.medical_conditions).toBe(
      'bpenc:v1:s:cipher(legacy-condition-W011)',
    );
    expect(data.immunization_status).toBe(
      'bpenc:v1:j:cipher({"vaccine":"legacy-MMR-W011"})',
    );
    expect(data.encryption_version).toBe(1);
  });
});
