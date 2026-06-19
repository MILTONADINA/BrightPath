import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { InvitePrincipalDto } from './invite-principal.dto';

// R-input-validation: name was a bare @IsString and is now bounded with
// @MaxLength(255).
describe('InvitePrincipalDto', () => {
  it('passes with a valid email + name', async () => {
    const dto = plainToInstance(InvitePrincipalDto, {
      email: 'principal@brightpath.school',
      name: 'Grace Principal',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a malformed email', async () => {
    const dto = plainToInstance(InvitePrincipalDto, {
      email: 'not-an-email',
      name: 'Grace Principal',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'email')).toBeDefined();
  });

  it('rejects an over-long name (>255 chars)', async () => {
    const dto = plainToInstance(InvitePrincipalDto, {
      email: 'principal@brightpath.school',
      name: 'x'.repeat(256),
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });

  it('rejects a missing name', async () => {
    const dto = plainToInstance(InvitePrincipalDto, {
      email: 'principal@brightpath.school',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'name')).toBeDefined();
  });
});
