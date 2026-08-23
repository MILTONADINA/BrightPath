import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  RecordUserConsentsDto,
  UserConsentPurpose,
} from './user-consent-history.dto';

describe('RecordUserConsentsDto', () => {
  it('accepts a bounded validated consent decision', async () => {
    const dto = plainToInstance(RecordUserConsentsDto, {
      consents: [
        {
          purpose: UserConsentPurpose.PRIVACY_POLICY,
          version: '2026-05-29',
          accepted: true,
        },
      ],
    });
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it.each([
    { consents: [] },
    {
      consents: [{ purpose: 'arbitrary', version: 'latest', accepted: 'yes' }],
    },
    {
      consents: Array.from({ length: 11 }, () => ({
        purpose: UserConsentPurpose.PRIVACY_POLICY,
        version: '2026-05-29',
        accepted: true,
      })),
    },
  ])('rejects malformed or unbounded request body %#', async (body) => {
    const errors = await validate(plainToInstance(RecordUserConsentsDto, body));
    expect(errors.length).toBeGreaterThan(0);
  });
});
