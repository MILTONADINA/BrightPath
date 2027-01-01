import { BadRequestException } from '@nestjs/common';
import type { StaffDataPartition } from '../common/capabilities/employment-relationships.capabilities';
import type { EncryptionService } from '../common/encryption.service';

/**
 * One typed column per value, per partition. `secret` values are stored
 * encrypted in `<field>_ciphertext`; `date` is a calendar date; `minor` is a
 * whole number of minor currency units.
 */
type Kind = 'text' | 'secret' | 'date' | 'minor';

export const PARTITION_FIELDS: Record<
  StaffDataPartition,
  Readonly<Record<string, Kind>>
> = {
  contact: { phone: 'text', address_line: 'text' },
  identity: {
    document_type: 'text',
    document_number: 'secret',
    expires_on: 'date',
  },
  safeguarding: { check_outcome: 'text', checked_on: 'date' },
  qualifications: { title: 'text', awarded_on: 'date' },
  health: { accommodation: 'secret', review_on: 'date' },
  conduct: { record_kind: 'text', occurred_on: 'date' },
  performance: { rating: 'text', reviewed_on: 'date' },
  compensation: { currency: 'text', pay_amount_minor: 'minor', pay_period: 'text' },
  bank_tax: {
    bank_name: 'text',
    account_number: 'secret',
    tax_number: 'secret',
  },
};

/** Fields a write may leave out; every other field of the partition is needed. */
const OPTIONAL = new Set([
  'address_line',
  'expires_on',
  'awarded_on',
  'review_on',
  'tax_number',
]);

export type PartitionValues = Record<string, string | number | null>;

/** The partition's own fields and nothing else, complete. */
export function partitionValues(
  partition: StaffDataPartition,
  input: Record<string, unknown>,
): PartitionValues {
  const fields = PARTITION_FIELDS[partition];
  const given = Object.keys(input).filter((key) => input[key] !== undefined);
  const foreign = given.filter((key) => !(key in fields));
  const missing = Object.keys(fields).filter(
    (key) => !OPTIONAL.has(key) && !given.includes(key),
  );
  if (foreign.length > 0 || missing.length > 0) {
    throw new BadRequestException({
      code: 'VALIDATION.REQUEST.INVALID',
      message: 'These are not the values of this kind of record',
    });
  }
  return Object.fromEntries(
    Object.keys(fields).map((key) => [
      key,
      (input[key] as string | number | undefined) ?? null,
    ]),
  );
}

export function toColumns(
  partition: StaffDataPartition,
  values: PartitionValues,
  encryption: EncryptionService,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(PARTITION_FIELDS[partition]).map(
      ([field, kind]): [string, unknown] => {
        const value = values[field];
        if (kind === 'secret')
          return [
            `${field}_ciphertext`,
            value === null ? null : encryption.encrypt(String(value)),
          ];
        if (value === null) return [field, null];
        if (kind === 'date')
          return [field, new Date(`${String(value)}T00:00:00.000Z`)];
        if (kind === 'minor') return [field, BigInt(value)];
        return [field, value];
      },
    ),
  );
}

export function fromColumns(
  partition: StaffDataPartition,
  row: Record<string, unknown>,
  encryption: EncryptionService,
): PartitionValues {
  return Object.fromEntries(
    Object.entries(PARTITION_FIELDS[partition]).map(([field, kind]) => {
      if (kind === 'secret') {
        const stored = row[`${field}_ciphertext`] as string | null | undefined;
        return [field, stored ? encryption.decrypt(stored) : null];
      }
      const value = row[field] as string | number | bigint | Date | null;
      if (value === null || value === undefined) return [field, null];
      if (value instanceof Date)
        return [field, value.toISOString().slice(0, 10)];
      return [field, typeof value === 'bigint' ? Number(value) : value];
    }),
  );
}

export function partitionSelect(
  partition: StaffDataPartition,
): Record<string, true> {
  return Object.fromEntries(
    Object.entries(PARTITION_FIELDS[partition]).map(([field, kind]) => [
      kind === 'secret' ? `${field}_ciphertext` : field,
      true as const,
    ]),
  );
}
