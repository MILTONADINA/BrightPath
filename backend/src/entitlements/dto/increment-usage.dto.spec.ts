import { ParseEnumPipe } from '@nestjs/common';
import { validate } from 'class-validator';
import { EntitlementsIncrementUsageDto } from './increment-usage.dto';
import { QuotaCounterKey } from '../quota-counter-key';

describe('EntitlementsIncrementUsageDto', () => {
  it.each([
    QuotaCounterKey.MAX_STUDENTS,
    QuotaCounterKey.MAX_STAFF,
    QuotaCounterKey.SMS_MESSAGES,
  ])('accepts the canonical counter key %s', async (counterKey) => {
    const dto = Object.assign(new EntitlementsIncrementUsageDto(), {
      counterKey,
      incrementBy: 1,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects a client-selected unknown counter key', async () => {
    const dto = Object.assign(new EntitlementsIncrementUsageDto(), {
      counterKey: 'attacker-controlled-counter-tag',
      incrementBy: 1,
    });

    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isEnum');
  });

  it('uses the same canonical enum for query validation', async () => {
    const pipe = new ParseEnumPipe(QuotaCounterKey);

    await expect(
      pipe.transform(QuotaCounterKey.MAX_STAFF, {
        type: 'query',
        metatype: String,
        data: 'counterKey',
      }),
    ).resolves.toBe(QuotaCounterKey.MAX_STAFF);
    await expect(
      pipe.transform('staff_count', {
        type: 'query',
        metatype: String,
        data: 'counterKey',
      }),
    ).rejects.toThrow('Validation failed');
  });
});
