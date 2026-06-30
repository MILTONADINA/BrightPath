import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ConsentPreferencesDto,
  UpdateConsentsDto,
} from './update-consents.dto';

describe('UpdateConsentsDto', () => {
  it('accepts a valid consents object and transforms the nested DTO', async () => {
    const dto = plainToInstance(UpdateConsentsDto, {
      consents: { marketing: true, analytics: false },
    });
    expect(dto.consents).toBeInstanceOf(ConsentPreferencesDto);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('accepts an empty consents object (all nested fields optional)', async () => {
    const dto = plainToInstance(UpdateConsentsDto, { consents: {} });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects when consents is missing', async () => {
    const dto = plainToInstance(UpdateConsentsDto, {});
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'consents')).toHaveLength(1);
  });

  it('rejects when consents is not an object', async () => {
    const dto = plainToInstance(UpdateConsentsDto, {
      consents: 'nope' as unknown as object,
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'consents')).toHaveLength(1);
  });

  it('rejects a non-boolean nested consent value (nested validation runs)', async () => {
    const dto = plainToInstance(UpdateConsentsDto, {
      consents: { marketing: 'yes' as unknown as boolean },
    });
    const errors = await validate(dto);
    const consentsError = errors.find((e) => e.property === 'consents');
    expect(consentsError).toBeDefined();
    expect(consentsError?.children?.[0]?.property).toBe('marketing');
  });

  it('accepts the onboarding consent payload through forbidNonWhitelisted', async () => {
    // Regression: the onboarding ConsentStep sends GDPR acceptance timestamps
    // + communications_opt_in. Before the DTO was extended these keys were
    // rejected as "should not exist" by the nested whitelist, 400-ing the
    // onboarding submit and trapping the user on the consent step.
    const now = new Date().toISOString();
    const dto = plainToInstance(UpdateConsentsDto, {
      consents: {
        terms_accepted_at: now,
        privacy_accepted_at: now,
        data_processing_accepted_at: now,
        communications_opt_in: true,
      },
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
  });

  it('rejects a non-ISO acceptance timestamp', async () => {
    const dto = plainToInstance(UpdateConsentsDto, {
      consents: { terms_accepted_at: 'not-a-date' },
    });
    const errors = await validate(dto);
    const consentsError = errors.find((e) => e.property === 'consents');
    expect(consentsError).toBeDefined();
    expect(consentsError?.children?.[0]?.property).toBe('terms_accepted_at');
  });

  it('passes whitelist validation so forbidNonWhitelisted does not 400', async () => {
    // The global pipe uses whitelist + forbidNonWhitelisted. A decorated
    // property survives; an undecorated one would be flagged. consents must
    // carry a validation decorator for the endpoint to be reachable.
    const dto = plainToInstance(UpdateConsentsDto, {
      consents: { email: true },
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
  });
});
