import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { BatchCheckConsentsDto } from './consents.dto';

const UUID = '11111111-1111-4111-8111-111111111111';

// R14-06: userIds drives a single `user_id = ANY(...)` $queryRaw; the IN-list is
// bounded 1..500 so a caller cannot force a multi-megabyte query plan.
describe('BatchCheckConsentsDto userIds bounds (R14-06)', () => {
  const makeIds = (n: number) => Array.from({ length: n }, () => UUID);

  it('passes with a small valid uuid list', async () => {
    const dto = plainToInstance(BatchCheckConsentsDto, {
      userIds: makeIds(2),
      type: 'analytics',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an empty userIds array (ArrayMinSize)', async () => {
    const dto = plainToInstance(BatchCheckConsentsDto, {
      userIds: [],
      type: 'analytics',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'userIds')).toBe(true);
  });

  it('rejects a userIds array above the 500 cap (ArrayMaxSize)', async () => {
    const dto = plainToInstance(BatchCheckConsentsDto, {
      userIds: makeIds(501),
      type: 'analytics',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'userIds')).toBe(true);
  });

  it('accepts a userIds array at the boundary (500)', async () => {
    const dto = plainToInstance(BatchCheckConsentsDto, {
      userIds: makeIds(500),
      type: 'analytics',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'userIds')).toBe(false);
  });

  it('rejects a non-uuid element', async () => {
    const dto = plainToInstance(BatchCheckConsentsDto, {
      userIds: ['not-a-uuid'],
      type: 'analytics',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'userIds')).toBe(true);
  });
});
