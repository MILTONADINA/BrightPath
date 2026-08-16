import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ValidationPipe } from '@nestjs/common';
import { MarkPasswordChangedDto } from './mark-password-changed.dto';

describe('MarkPasswordChangedDto', () => {
  it('rejects an empty acknowledgement without a replacement password', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {});
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'newPassword')).toHaveLength(1);
  });

  it('accepts a valid newPassword', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {
      newPassword: 'StrongP@ss1!',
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

  it('rejects every client-selected currentSessionId as non-whitelisted', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      pipe.transform(
        {
          newPassword: 'StrongP@ss1!',
          currentSessionId: '11111111-1111-4111-8111-111111111111',
        },
        { type: 'body', metatype: MarkPasswordChangedDto },
      ),
    ).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          'property currentSessionId should not exist',
        ]),
      },
    });
  });

  it('still validates newPassword when an obsolete session field is supplied', async () => {
    const dto = plainToInstance(MarkPasswordChangedDto, {
      newPassword: 123,
      currentSessionId: 'not-a-uuid',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'newPassword')).toHaveLength(1);
  });
});
