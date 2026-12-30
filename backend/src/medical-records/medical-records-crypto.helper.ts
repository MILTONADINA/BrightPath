import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { EncryptionService } from '../common/encryption.service';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';

export const MEDICAL_FIELD_CODECS = {
  blood_group: 'string',
  genotype: 'string',
  known_allergies: 'string',
  current_medications: 'string',
  medical_conditions: 'string',
  disabilities: 'string',
  immunization_status: 'json',
  insurance_provider: 'string',
  insurance_policy_number: 'string',
  emergency_medical_contact: 'string',
  special_dietary_requirements: 'string',
} as const;

export const MEDICAL_PROTECTED_FIELDS = Object.keys(
  MEDICAL_FIELD_CODECS,
) as Array<keyof typeof MEDICAL_FIELD_CODECS>;

const LEGACY_ENCRYPTED_FIELDS = new Set<string>([
  'blood_group',
  'genotype',
  'known_allergies',
  'current_medications',
  'insurance_policy_number',
]);
const ENCRYPTED_PREFIX = 'bpenc:v1:';
const PLAIN_PREFIX = 'bpplain:v0:';
const LEGACY_PREFIX = 'bplegacy:v0:';

function integrityFailure(): never {
  throw new UnprocessableEntityException({
    code: 'MEDICAL_DATA_INTEGRITY_ERROR',
    message: 'Stored medical data failed integrity verification',
  });
}

function isEmpty(value: unknown): boolean {
  return (
    value === undefined ||
    value === null ||
    value === '' ||
    value === Prisma.JsonNull ||
    value === Prisma.DbNull
  );
}

function serialized(codec: 'string' | 'json', value: unknown): string {
  if (codec === 'json') return JSON.stringify(value);
  return String(value);
}

function parsePlaintext(codec: 'string' | 'json', value: string): unknown {
  if (codec === 'string') return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed;
  } catch {
    return integrityFailure();
  }
}

function envelope(codec: 'string' | 'json', ciphertext: string): string {
  return `${ENCRYPTED_PREFIX}${codec === 'json' ? 'j' : 's'}:${ciphertext}`;
}

function markerPayload(
  value: string,
  prefix: string,
  codec: 'string' | 'json',
): string | null {
  const marker = `${prefix}${codec === 'json' ? 'j' : 's'}:`;
  return value.startsWith(marker) ? value.slice(marker.length) : null;
}

function looksLikeLegacyCiphertext(value: string): boolean {
  if (value.length < 44 || value.length % 4 !== 0) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function decryptAuthenticated(
  encryption: EncryptionService,
  ciphertext: string,
): string {
  try {
    return encryption.decrypt(ciphertext);
  } catch {
    return integrityFailure();
  }
}

function plaintextForMigration(
  field: string,
  codec: 'string' | 'json',
  value: unknown,
  encryption: EncryptionService,
): string {
  const stored = typeof value === 'string' ? value : serialized(codec, value);
  const current = markerPayload(stored, ENCRYPTED_PREFIX, codec);
  if (current !== null) return decryptAuthenticated(encryption, current);
  const explicitlyPlain = markerPayload(stored, PLAIN_PREFIX, codec);
  if (explicitlyPlain !== null) return explicitlyPlain;
  const legacy = markerPayload(stored, LEGACY_PREFIX, codec);
  const candidate = legacy ?? stored;
  if (legacy !== null || LEGACY_ENCRYPTED_FIELDS.has(field)) {
    try {
      const decrypted = encryption.decrypt(candidate);
      if (decrypted !== candidate) return decrypted;
    } catch {
      if (looksLikeLegacyCiphertext(candidate)) return integrityFailure();
    }
  }
  return candidate;
}

export function encryptMedicalRecord<T extends Record<string, unknown>>(
  data: T,
  encryption: EncryptionService,
): T {
  const result: Record<string, unknown> = { ...data };
  for (const field of MEDICAL_PROTECTED_FIELDS) {
    const value = result[field];
    if (isEmpty(value)) continue;
    const codec = MEDICAL_FIELD_CODECS[field];
    const stored = typeof value === 'string' ? value : serialized(codec, value);
    if (markerPayload(stored, ENCRYPTED_PREFIX, codec) !== null) continue;
    const plaintext = plaintextForMigration(field, codec, value, encryption);
    result[field] = envelope(codec, encryption.encrypt(plaintext));
  }
  result.encryption_version = 1;
  return result as T;
}

export function decryptMedicalRecord<T extends Record<string, unknown>>(
  record: T,
  encryption: EncryptionService,
): T {
  if (!record) return record;
  const result: Record<string, unknown> = { ...record };
  for (const field of MEDICAL_PROTECTED_FIELDS) {
    const value = result[field];
    if (isEmpty(value)) continue;
    if (typeof value !== 'string') return integrityFailure();
    const codec = MEDICAL_FIELD_CODECS[field];
    const current = markerPayload(value, ENCRYPTED_PREFIX, codec);
    if (current !== null) {
      result[field] = parsePlaintext(
        codec,
        decryptAuthenticated(encryption, current),
      );
      continue;
    }
    const explicitlyPlain = markerPayload(value, PLAIN_PREFIX, codec);
    if (explicitlyPlain !== null) {
      result[field] = parsePlaintext(codec, explicitlyPlain);
      continue;
    }
    const legacy = markerPayload(value, LEGACY_PREFIX, codec);
    const candidate = legacy ?? value;
    if (legacy !== null || LEGACY_ENCRYPTED_FIELDS.has(field)) {
      try {
        const decrypted = encryption.decrypt(candidate);
        if (decrypted !== candidate) {
          result[field] = parsePlaintext(codec, decrypted);
          continue;
        }
      } catch {
        // Only the migration's explicit plaintext marker may bypass auth.
      }
    }
    return integrityFailure();
  }
  return result as T;
}

function protectedStorage(
  record: Record<string, unknown>,
): Prisma.student_medical_recordsUncheckedUpdateInput {
  return Object.fromEntries([
    ...MEDICAL_PROTECTED_FIELDS.map((field) => [field, record[field]]),
    ['encryption_version', 1],
  ]) as Prisma.student_medical_recordsUncheckedUpdateInput;
}

export async function migrateMedicalEncryptionEnvelopes(
  prisma: PrismaService,
  encryption: EncryptionService,
) {
  if (!prisma.student_medical_records?.findMany) return;
  return requireAppliedSchema(
    'Medical encryption envelope migration',
    PENDING_MIGRATION.MEDICAL_ENCRYPTION_ENVELOPES,
    async () => {
      for (;;) {
        const rows = await prisma.student_medical_records.findMany({
          where: { encryption_version: { lt: 1 } },
          orderBy: { id: 'asc' },
          take: 100,
        });
        if (rows.length === 0) return;
        for (const row of rows) {
          const encrypted = encryptMedicalRecord(row, encryption);
          // The sweep reads every tenant by design; each write is pinned to
          // the tenant of the row it read (INV-TENANCY-001).
          await prisma.student_medical_records.update({
            where: { id: row.id, tenant_id: row.tenant_id },
            data: protectedStorage(encrypted),
          });
        }
      }
    },
  );
}
