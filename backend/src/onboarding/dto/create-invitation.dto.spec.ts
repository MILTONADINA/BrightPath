import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateInvitationDto } from './create-invitation.dto';

describe('CreateInvitationDto', () => {
  it('validates with metadata provided (L57 arm=0)', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      metadata: { key: 'value' },
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without metadata (L57 arm=1)', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'metadata');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L57 arm=0/1 — metadata present/absent
  it('should accept invitation dto with metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./create-invitation.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      email: 'test@test.com',
      role: 'teacher',
      metadata: { source: 'bulk' },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('should accept invitation dto without metadata', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./create-invitation.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      email: 'test@test.com',
      role: 'teacher',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'metadata')).toHaveLength(0);
  });

  it('accepts a username-only invitation with no email (email optional)', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      role: 'teacher',
      username: 'john.doe',
      display_name: 'John Doe',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'email')).toHaveLength(0);
  });

  it('still rejects a malformed email when one is provided', async () => {
    const dto = plainToInstance(CreateInvitationDto, {
      role: 'teacher',
      email: 'not-an-email',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'email').length).toBeGreaterThan(
      0,
    );
  });
});
