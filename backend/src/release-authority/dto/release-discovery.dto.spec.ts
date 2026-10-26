import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { ReleaseDiscoveryQueryDto } from './release-discovery.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const run = (value: object) =>
  pipe.transform(value, { type: 'query', metatype: ReleaseDiscoveryQueryDto });

describe('ReleaseDiscoveryQueryDto limit', () => {
  it('defaults to 100 and accepts a plain integer', async () => {
    await expect(run({})).resolves.toMatchObject({ limit: 100 });
    await expect(run({ limit: '25' })).resolves.toMatchObject({ limit: 25 });
  });

  it.each(['5abc', '1e1', ' 5', '5 ', '0', '101', '-1', '1.5', ''])(
    'rejects limit=%j',
    async (limit) => {
      await expect(run({ limit })).rejects.toThrow(BadRequestException);
    },
  );
});
