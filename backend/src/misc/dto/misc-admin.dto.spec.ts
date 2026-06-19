import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateEmailWhitelistDto } from './misc-admin.dto';

describe('CreateEmailWhitelistDto.email', () => {
  async function emailErrors(value: unknown) {
    const dto = plainToInstance(CreateEmailWhitelistDto, { email: value });
    return (await validate(dto)).some((e) => e.property === 'email');
  }

  it('accepts a valid email address', async () => {
    expect(await emailErrors('teacher@school.example')).toBe(false);
  });

  // Pre-approving a non-email string would let any token slip into the
  // whitelist; @IsEmail makes the value a real address.
  it('rejects a non-email string (@IsEmail)', async () => {
    expect(await emailErrors('not-an-email')).toBe(true);
  });

  it('rejects an email over MaxLength(320)', async () => {
    const local = 'a'.repeat(310);
    expect(await emailErrors(`${local}@x.com`)).toBe(true);
  });
});
