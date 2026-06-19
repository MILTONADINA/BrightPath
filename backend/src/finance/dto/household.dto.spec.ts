import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateHouseholdDto, UpdateHouseholdDto } from './household.dto';

// R-input-validation: primary_contact_email was a bare optional @IsString, so
// any free-text could be stored as a contact email. It is now @IsEmail() on
// both the create and update DTOs (kept optional + length-bounded).
describe('household DTO email validation', () => {
  describe.each([
    ['CreateHouseholdDto', CreateHouseholdDto, { name: 'Doe Household' }],
    ['UpdateHouseholdDto', UpdateHouseholdDto, {}],
  ])('%s', (_label, Dto, base) => {
    it('accepts a valid primary_contact_email', async () => {
      const dto = plainToInstance(Dto, {
        ...base,
        primary_contact_email: 'parent@example.com',
      });
      const errors = await validate(dto);
      expect(
        errors.find((e) => e.property === 'primary_contact_email'),
      ).toBeUndefined();
    });

    it('rejects a malformed primary_contact_email', async () => {
      const dto = plainToInstance(Dto, {
        ...base,
        primary_contact_email: 'not-an-email',
      });
      const errors = await validate(dto);
      expect(
        errors.find((e) => e.property === 'primary_contact_email'),
      ).toBeDefined();
    });

    it('allows an omitted primary_contact_email (optional)', async () => {
      const dto = plainToInstance(Dto, { ...base });
      const errors = await validate(dto);
      expect(
        errors.find((e) => e.property === 'primary_contact_email'),
      ).toBeUndefined();
    });
  });
});
