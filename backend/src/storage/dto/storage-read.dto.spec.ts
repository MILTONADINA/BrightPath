import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { StorageReadDto } from './storage-read.dto';

const sharedResourceId = '00000000-0000-4000-8000-000000000001';

describe('StorageReadDto file index follows the 50-file resource bound', () => {
  it.each([0, 49])('accepts the boundary index %s', async (fileIndex) => {
    const dto = plainToInstance(StorageReadDto, {
      sharedResourceId,
      fileIndex,
    });
    expect(await validate(dto)).toEqual([]);
  });

  it.each([-1, 50, 0.5, Number.MAX_SAFE_INTEGER])(
    'rejects the out-of-range or non-integer index %s',
    async (fileIndex) => {
      const dto = plainToInstance(StorageReadDto, {
        sharedResourceId,
        fileIndex,
      });
      const errors = await validate(dto);
      expect(errors.map((error) => error.property)).toEqual(['fileIndex']);
    },
  );
});
