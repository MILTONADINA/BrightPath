import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SessionPageQueryDto } from './security.dto';

describe('SessionPageQueryDto', () => {
  it('accepts and transforms a bounded page request', async () => {
    const dto = plainToInstance(SessionPageQueryDto, {
      cursor: '5a731c9d-4f55-43fc-b956-2d04aa9ce387',
      limit: '100',
    });

    expect(await validate(dto)).toEqual([]);
    expect(dto.limit).toBe(100);
  });

  it('rejects an unbounded page size', async () => {
    const dto = plainToInstance(SessionPageQueryDto, { limit: '101' });
    const errors = await validate(dto);

    expect(errors).not.toHaveLength(0);
    expect(errors[0]?.property).toBe('limit');
  });
});
