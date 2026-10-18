import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { GrantConsentDto } from './consents.dto';

describe('GrantConsentDto API contract', () => {
  const pipe = new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  it('accepts the explicitly unversioned processing-consent payload', async () => {
    await expect(
      pipe.transform(
        { type: 'marketing-tag' },
        { type: 'body', metatype: GrantConsentDto },
      ),
    ).resolves.toEqual(expect.objectContaining({ type: 'marketing-tag' }));
  });

  it('rejects version rather than accepting and silently discarding it', async () => {
    await expect(
      pipe.transform(
        { type: 'marketing-tag', version: '2.0-tag' },
        { type: 'body', metatype: GrantConsentDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
