import {
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  MEDICAL_FIELD_CODECS,
  decryptMedicalRecord,
  encryptMedicalRecord,
  migrateMedicalEncryptionEnvelopes,
} from './medical-records-crypto.helper';

/**
 * Envelope-level unit tests for the PHI codec itself. The service-level spec
 * (medical-records-w011.spec.ts) covers the happy paths; this file pins the
 * fail-closed edges, where the alternative to an integrity error is handing a
 * clinician unauthenticated blood-group / allergy data as if it were verified.
 */
const encryption = {
  encrypt: jest.fn((value: string) => `cipher(${value})`),
  decrypt: jest.fn((value: string) => {
    if (!value.startsWith('cipher(') || !value.endsWith(')')) {
      throw new Error('authentication failed');
    }
    return value.slice(7, -1);
  }),
};

/** The response body a caller sees for unverifiable stored PHI. */
function integrityResponse(run: () => unknown) {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(UnprocessableEntityException);
    return (error as UnprocessableEntityException).getResponse();
  }
  throw new Error('expected a medical data integrity failure');
}

describe('medical-records crypto helper', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('encryptMedicalRecord', () => {
    it('never re-encrypts an already-enveloped value', () => {
      const stored = {
        blood_group: 'bpenc:v1:s:cipher(O+)',
        immunization_status: 'bpenc:v1:j:cipher({"mmr":true})',
      };

      const result = encryptMedicalRecord({ ...stored }, encryption as never);

      // Double-wrapping would make the row permanently unreadable by
      // decryptMedicalRecord, which unwraps exactly one envelope.
      expect(result.blood_group).toBe(stored.blood_group);
      expect(result.immunization_status).toBe(stored.immunization_status);
      expect(encryption.encrypt).not.toHaveBeenCalled();
      expect(result.encryption_version).toBe(1);
    });

    it('stores a non-string value under a string codec as its text form', () => {
      const result = encryptMedicalRecord(
        { medical_conditions: 42 },
        encryption as never,
      );

      expect(result.medical_conditions).toBe('bpenc:v1:s:cipher(42)');
      expect(
        decryptMedicalRecord(
          { medical_conditions: result.medical_conditions },
          encryption as never,
        ).medical_conditions,
      ).toBe('42');
      expect(MEDICAL_FIELD_CODECS.medical_conditions).toBe('string');
    });

    it('refuses to re-wrap legacy ciphertext that fails authentication', () => {
      // 44 base64 characters: the shape EncryptionService.encrypt emits, so this
      // is unauthenticated ciphertext — NOT plaintext to be encrypted as-is.
      const tampered = 'A'.repeat(44);

      const body = integrityResponse(() =>
        encryptMedicalRecord({ blood_group: tampered }, encryption as never),
      );

      expect(body).toMatchObject({ code: 'MEDICAL_DATA_INTEGRITY_ERROR' });
      expect(encryption.encrypt).not.toHaveBeenCalled();
    });

    it('treats a same-length non-base64 legacy value as plaintext to migrate', () => {
      const plaintext = `${'A'.repeat(43)}@`;

      const result = encryptMedicalRecord(
        { blood_group: plaintext },
        encryption as never,
      );

      expect(result.blood_group).toBe(`bpenc:v1:s:cipher(${plaintext})`);
      expect(encryption.encrypt).toHaveBeenCalledWith(plaintext);
    });
  });

  describe('decryptMedicalRecord', () => {
    it('fails closed on a stored value that is not a string', () => {
      const body = integrityResponse(() =>
        decryptMedicalRecord(
          { known_allergies: ['peanuts'] },
          encryption as never,
        ),
      );

      expect(body).toMatchObject({ code: 'MEDICAL_DATA_INTEGRITY_ERROR' });
      // Fail closed BEFORE any crypto: a JSON array in a string column is
      // corruption, not an envelope to attempt.
      expect(encryption.decrypt).not.toHaveBeenCalled();
    });

    it('turns unparseable JSON PHI into an integrity error, not a raw SyntaxError', () => {
      const body = integrityResponse(() =>
        decryptMedicalRecord(
          { immunization_status: 'bpplain:v0:j:{"vaccine":' },
          encryption as never,
        ),
      );

      expect(body).toMatchObject({ code: 'MEDICAL_DATA_INTEGRITY_ERROR' });
    });

    it('rejects unmarked plaintext in a legacy-encrypted field after decryption fails', () => {
      const body = integrityResponse(() =>
        decryptMedicalRecord({ genotype: 'AS' }, encryption as never),
      );

      expect(body).toMatchObject({ code: 'MEDICAL_DATA_INTEGRITY_ERROR' });
      // The legacy branch is attempted, and its failure must not fall through to
      // returning 'AS' as if it had been authenticated.
      expect(encryption.decrypt).toHaveBeenCalledWith('AS');
    });

    it('does not accept a decrypt that merely echoes its input as authentication', () => {
      // A decrypt that hands back exactly what it was given has verified
      // nothing, so the legacy branch must fall through to the integrity error
      // instead of publishing the stored bytes as a blood group.
      const echo = {
        encrypt: jest.fn(),
        decrypt: jest.fn((value: string) => value),
      };

      const body = integrityResponse(() =>
        decryptMedicalRecord({ blood_group: 'cipher(O+)' }, echo as never),
      );

      expect(body).toMatchObject({ code: 'MEDICAL_DATA_INTEGRITY_ERROR' });
      expect(echo.decrypt).toHaveBeenCalledWith('cipher(O+)');
    });

    it('returns the record untouched when it is falsy', () => {
      expect(
        decryptMedicalRecord(
          null as unknown as Record<string, unknown>,
          encryption as never,
        ),
      ).toBeNull();
      expect(encryption.decrypt).not.toHaveBeenCalled();
    });
  });

  describe('migrateMedicalEncryptionEnvelopes', () => {
    it('is a no-op when the medical-records delegate is unavailable', async () => {
      await expect(
        migrateMedicalEncryptionEnvelopes({} as never, encryption as never),
      ).resolves.toBeUndefined();
      expect(encryption.encrypt).not.toHaveBeenCalled();
    });

    it('is a no-op when the delegate exposes no findMany', async () => {
      const prisma = { student_medical_records: { update: jest.fn() } };

      await expect(
        migrateMedicalEncryptionEnvelopes(prisma as never, encryption as never),
      ).resolves.toBeUndefined();
      expect(prisma.student_medical_records.update).not.toHaveBeenCalled();
    });

    it('scans version-zero rows in id order and stops on an empty page', async () => {
      const prisma = {
        student_medical_records: {
          findMany: jest.fn().mockResolvedValue([]),
          update: jest.fn(),
        },
      };

      await migrateMedicalEncryptionEnvelopes(
        prisma as never,
        encryption as never,
      );

      expect(prisma.student_medical_records.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.student_medical_records.findMany).toHaveBeenCalledWith({
        where: { encryption_version: { lt: 1 } },
        orderBy: { id: 'asc' },
        take: 100,
      });
      expect(prisma.student_medical_records.update).not.toHaveBeenCalled();
    });

    it('reports the pending migration instead of leaking an undefined-column error', async () => {
      const prisma = {
        student_medical_records: {
          findMany: jest.fn().mockRejectedValue({ code: 'P2022' }),
          update: jest.fn(),
        },
      };

      await expect(
        migrateMedicalEncryptionEnvelopes(prisma as never, encryption as never),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      await expect(
        migrateMedicalEncryptionEnvelopes(prisma as never, encryption as never),
      ).rejects.toThrow('20260817032000_w011_medical_encryption_envelopes.sql');
    });
  });
});
