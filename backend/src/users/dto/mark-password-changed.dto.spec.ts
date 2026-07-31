import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { MarkPasswordChangedDto } from './mark-password-changed.dto';

describe('MarkPasswordChangedDto', () => {
  const validUuid = '11111111-1111-4111-8111-111111111111';

  it('rejects an empty acknowledgement without a replacement password', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {});
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'newPassword')).toHaveLength(1);
  });

  it('accepts a valid newPassword and currentSessionId', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {
      newPassword: 'StrongP@ss1!',
      currentSessionId: validUuid,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-string newPassword', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {
      newPassword: 123 as unknown as string,
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'newPassword')).toHaveLength(1);
  });

  it('rejects a newPassword that exceeds the max length', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {
      newPassword: 'a'.repeat(201),
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'newPassword')).toHaveLength(1);
  });

  it('rejects a currentSessionId that is not a v4 UUID', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {
      currentSessionId: 'not-a-uuid',
    });
    const errors = await validate(dto);
    expect(
      errors.filter((e) => e.property === 'currentSessionId'),
    ).toHaveLength(1);
  });
});
