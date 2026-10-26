import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListLibraryTitlesQueryDto } from './library-cursor-query.dto';

describe('library cursor query limit parsing', () => {
  const errorsFor = async (limit: string) =>
    (await validate(plainToInstance(ListLibraryTitlesQueryDto, { limit }))).map(
      (e) => e.property,
    );

  it.each(['0x10', '1e1', '5abc', ' 7', '1.0', '-3'])(
    'rejects the non-decimal limit %j',
    async (limit) => {
      expect(await errorsFor(limit)).toContain('limit');
    },
  );

  it('accepts a plain decimal limit', async () => {
    expect(await errorsFor('10')).not.toContain('limit');
  });
});
