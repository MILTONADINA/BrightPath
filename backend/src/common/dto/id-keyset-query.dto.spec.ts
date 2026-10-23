import { ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { IdKeysetQueryDto } from './id-keyset-query.dto';

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const meta: ArgumentMetadata = { type: 'query', metatype: IdKeysetQueryDto };
const UUID = '3f1c2a4e-5b6d-4e8f-9a0b-1c2d3e4f5a6b';

describe('IdKeysetQueryDto', () => {
  it('coerces limit and keeps a uuid cursor', async () => {
    const query = await pipe.transform({ limit: '50', after: UUID }, meta);
    expect(query).toMatchObject({ limit: 50, after: UUID });
  });

  it('defaults limit to 25 when omitted', async () => {
    const query = await pipe.transform({}, meta);
    expect(query.limit).toBe(25);
  });

  it.each([
    ['a non-uuid cursor', { after: 'not-a-uuid' }],
    ['an oversized cursor', { after: 'a'.repeat(5000) }],
    ['a limit above 100', { limit: '101' }],
    ['a zero limit', { limit: '0' }],
    ['a limit with trailing text', { limit: '10abc' }],
    ['a fractional limit', { limit: '10.5' }],
  ])('rejects %s', async (_name, raw) => {
    await expect(pipe.transform(raw, meta)).rejects.toMatchObject({
      status: 400,
    });
  });

  it.each(['before', 'page', 'sort'])(
    'rejects the unsupported %s parameter instead of ignoring it',
    async (name) => {
      await expect(
        pipe.transform({ [name]: name === 'page' ? '2' : 'x' }, meta),
      ).rejects.toMatchObject({ status: 400 });
    },
  );
});
