import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ActivityFeedQueryDto } from './activity-feed-query.dto';

describe('ActivityFeedQueryDto', () => {
  it('passes with no params (all optional)', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces an in-range limit and accepts an opaque cursor', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, {
      limit: '50',
      after: 'abc',
    });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(50);
    expect(dto.after).toBe('abc');
  });

  it('bounds the cursor length', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, {
      after: 'x'.repeat(2049),
    });
    expect((await validate(dto)).some((e) => e.property === 'after')).toBe(
      true,
    );
  });

  it('rejects a limit above 100', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, { limit: 101 });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'limit')).toBe(true);
  });

  it('has no offset: the global whitelist pipe rejects it as an unknown field', async () => {
    const dto = plainToInstance(ActivityFeedQueryDto, { offset: 5 });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.some((e) => e.property === 'offset')).toBe(true);
  });

  it('accepts a bounded search term and rejects an oversized one', async () => {
    expect(
      await validate(plainToInstance(ActivityFeedQueryDto, { search: 'fee' })),
    ).toHaveLength(0);
    const errors = await validate(
      plainToInstance(ActivityFeedQueryDto, { search: 'x'.repeat(201) }),
    );
    expect(errors.some((error) => error.property === 'search')).toBe(true);
  });

  it('accepts canonical categories and rejects invented action names', async () => {
    expect(
      await validate(
        plainToInstance(ActivityFeedQueryDto, { category: 'payments' }),
      ),
    ).toHaveLength(0);
    const errors = await validate(
      plainToInstance(ActivityFeedQueryDto, {
        category: 'payment_received',
      }),
    );
    expect(errors.some((error) => error.property === 'category')).toBe(true);
  });
});
