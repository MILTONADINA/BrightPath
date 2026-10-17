import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ImportGuardianLinkDto } from './import-guardian-link.dto';

const valid = {
  email: 'guardian@example.test',
  first_name: 'Amina',
  last_name: 'Diallo',
  phone: '+254700000001',
  admission_number: 'ADM-1',
  relationship: 'mother',
};

describe('ImportGuardianLinkDto', () => {
  it('accepts the complete canonical link evidence', async () => {
    await expect(
      validate(plainToInstance(ImportGuardianLinkDto, valid)),
    ).resolves.toHaveLength(0);
  });

  it.each([
    ['email', 'not-an-email'],
    ['first_name', '   '],
    ['last_name', ''],
    ['phone', '123'],
    ['admission_number', '   '],
    ['relationship', 'x'.repeat(51)],
  ] as const)('rejects invalid %s evidence', async (field, value) => {
    const errors = await validate(
      plainToInstance(ImportGuardianLinkDto, { ...valid, [field]: value }),
    );
    expect(errors.some((error) => error.property === field)).toBe(true);
  });
});
