import {
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';

const MAX_MAPPING_ENTRIES = 100;
const MAX_MAPPING_KEY_LENGTH = 100;
const MAX_MAPPING_VALUE_LENGTH = 200;
const MAX_MAPPING_BYTES = 16 * 1024;

@ValidatorConstraint({ name: 'boundedBulkImportMapping', async: false })
export class BulkImportMappingConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      return false;
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_MAPPING_ENTRIES) return false;
    if (Buffer.byteLength(JSON.stringify(value), 'utf8') > MAX_MAPPING_BYTES)
      return false;
    return entries.every(
      ([key, source]) =>
        key.length > 0 &&
        key.length <= MAX_MAPPING_KEY_LENGTH &&
        /^[A-Za-z][A-Za-z0-9_]*$/.test(key) &&
        typeof source === 'string' &&
        source.length > 0 &&
        source.length <= MAX_MAPPING_VALUE_LENGTH,
    );
  }

  defaultMessage(): string {
    return 'mapping must be a flat string map with at most 100 entries, 100-character keys, 200-character values, and 16 KiB encoded size';
  }
}
