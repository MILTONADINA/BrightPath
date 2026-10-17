import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BulkImportRequestDto } from './bulk-import.dto';

const base = {
  entityType: 'students',
  organizationId: '11111111-1111-4111-8111-111111111111',
  rows: [{}],
};

async function mappingErrors(mapping: unknown) {
  const dto = plainToInstance(BulkImportRequestDto, { ...base, mapping });
  const errors = await validate(dto);
  return errors.find((error) => error.property === 'mapping');
}

describe('BulkImportRequestDto mapping bounds', () => {
  it('accepts a bounded flat string mapping', async () => {
    await expect(
      mappingErrors({ full_name: 'Student Name' }),
    ).resolves.toBeUndefined();
  });

  it.each([
    ['nested values', { full_name: { source: 'Student Name' } }],
    ['non-string values', { full_name: 7 }],
    [
      'too many entries',
      Object.fromEntries(
        Array.from({ length: 101 }, (_, index) => [`field_${index}`, 'column']),
      ),
    ],
    ['an overlong key', { ['k'.repeat(101)]: 'column' }],
    ['an overlong value', { full_name: 'v'.repeat(201) }],
    [
      'an oversized encoding',
      Object.fromEntries(
        Array.from({ length: 100 }, (_, index) => [
          `field_${index}_${'k'.repeat(80)}`,
          'v'.repeat(200),
        ]),
      ),
    ],
  ])('rejects %s before hashing', async (_label, mapping) => {
    await expect(mappingErrors(mapping)).resolves.toBeDefined();
  });
});
