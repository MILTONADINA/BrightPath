import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { LogSensitiveActionDto } from './security-write.dto';

describe('LogSensitiveActionDto', () => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  it('accepts action context without client-authored proof state', async () => {
    await expect(
      pipe.transform(
        { action_type: 'view', entity_type: 'student', entity_id: 'student-1' },
        { type: 'body', metatype: LogSensitiveActionDto },
      ),
    ).resolves.toMatchObject({ entity_type: 'student' });
  });

  it.each(['reauth_completed', 'reauth_method', 'last_reauth_at', 'user_id'])(
    'rejects forged %s',
    async (field) => {
      await expect(
        pipe.transform(
          {
            action_type: 'view',
            entity_type: 'student',
            [field]: field === 'reauth_completed' ? true : 'forged',
          },
          { type: 'body', metatype: LogSensitiveActionDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );
});
