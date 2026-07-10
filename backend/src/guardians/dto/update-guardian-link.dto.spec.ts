import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateGuardianLinkDto } from './update-guardian-link.dto';
import { CustodyRights, GuardianRelationship } from './link-guardian.dto';

describe('UpdateGuardianLinkDto', () => {
  it('is a validatable class (not a TS type) so ValidationPipe runs', () => {
    // A class has a constructor; a TS `Partial<T>` type does not exist at runtime.
    expect(typeof UpdateGuardianLinkDto).toBe('function');
  });

  it('passes with a valid partial relationship update', async () => {
    const dto = plainToInstance(UpdateGuardianLinkDto, {
      relationship: GuardianRelationship.MOTHER,
      is_primary_contact: true,
      custody_rights: CustodyRights.FULL,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('passes with an empty body (all fields optional)', async () => {
    const dto = plainToInstance(UpdateGuardianLinkDto, {});
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('fails on an invalid relationship enum (validation now actually runs)', async () => {
    const dto = plainToInstance(UpdateGuardianLinkDto, {
      relationship: 'not-a-relationship',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('relationship');
  });

  it('fails on a non-boolean contact flag', async () => {
    const dto = plainToInstance(UpdateGuardianLinkDto, {
      is_emergency_contact: 'yes',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('is_emergency_contact');
  });

  it('fails on an invalid custody_rights enum', async () => {
    const dto = plainToInstance(UpdateGuardianLinkDto, {
      custody_rights: 'sole',
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].property).toBe('custody_rights');
  });

  it('does NOT seed contact-flag defaults on a partial PATCH (no silent reset)', () => {
    // Regression: field initializers (= false/= true) on the base DTO were
    // re-seeded by PartialType onto every instance, so a PATCH that omitted the
    // flags silently reset is_emergency_contact/can_pickup to their defaults.
    // With the initializers removed, omitted flags stay undefined → preserved.
    const dto = plainToInstance(UpdateGuardianLinkDto, {
      relationship: GuardianRelationship.MOTHER,
    }) as Record<string, unknown>;
    expect(dto.is_primary_contact).toBeUndefined();
    expect(dto.is_emergency_contact).toBeUndefined();
    expect(dto.can_pickup).toBeUndefined();
  });

  it('does not expose identity fields — link cannot be re-pointed', () => {
    // tenant_id / student_id / guardian_id are omitted from the editable DTO,
    // so with whitelist+forbidNonWhitelisted the pipe rejects/strips them.
    const keys = Object.keys(
      plainToInstance(UpdateGuardianLinkDto, {
        relationship: GuardianRelationship.FATHER,
      }),
    );
    expect(keys).not.toContain('tenant_id');
    expect(keys).not.toContain('student_id');
    expect(keys).not.toContain('guardian_id');
  });
});
