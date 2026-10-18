import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { InventoryListQueryDto } from './inventory-list-query.dto';

describe('InventoryListQueryDto', () => {
  it('transforms a bounded searchable page', async () => {
    const dto = plainToInstance(InventoryListQueryDto, {
      page: '2',
      limit: '100',
      search: 'projector',
    });

    await expect(validate(dto)).resolves.toEqual([]);
    expect(dto).toMatchObject({ page: 2, limit: 100, search: 'projector' });
  });

  it.each([{ page: '100001' }, { limit: '101' }, { search: 'x'.repeat(101) }])(
    'rejects an unsafe query: %p',
    async (value) => {
      const dto = plainToInstance(InventoryListQueryDto, value);
      expect(await validate(dto)).not.toHaveLength(0);
    },
  );
});
