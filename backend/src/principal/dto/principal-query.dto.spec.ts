import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrincipalOrphanedHodQueryDto } from './principal-query.dto';

describe('PrincipalOrphanedHodQueryDto', () => {
  it('accepts a tagged cursor and transforms the bounded page size', async () => {
    const dto = plainToInstance(PrincipalOrphanedHodQueryDto, {
      tenant_id: '00000000-0000-4000-8000-000000000220',
      cursor: '00000000-0000-4000-8000-000000000221',
      limit: '100',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.limit).toBe(100);
  });

  it.each([{ limit: 0 }, { limit: 101 }, { cursor: 'bad-cursor-W012' }])(
    'rejects invalid pagination %#',
    async (input) => {
      const errors = await validate(
        plainToInstance(PrincipalOrphanedHodQueryDto, input),
      );
      expect(errors.length).toBeGreaterThan(0);
    },
  );
});
