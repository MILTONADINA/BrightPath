import { validate } from 'class-validator';
import { SyncPushDto } from './sync-push.dto';

describe('SyncPushDto', () => {
  it('accepts an empty payload because every field is optional', async () => {
    await expect(validate(new SyncPushDto())).resolves.toEqual([]);
  });

  it('validates identifiers, string timestamps, and bounded version tags', async () => {
    const dto = new SyncPushDto();
    dto.id = 'not-a-uuid';
    dto.updated_at = 123 as never;
    dto._version = 'v'.repeat(51);

    const errors = await validate(dto);

    expect(errors.map(({ property }) => property).sort()).toEqual([
      '_version',
      'id',
      'updated_at',
    ]);
  });
});
