import { ValidationPipe } from '@nestjs/common';
import { ImportHistoryQueryDto } from './import-history-query.dto';

describe('ImportHistoryQueryDto', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const run = (value: Record<string, unknown>) =>
    pipe.transform(value, { type: 'query', metatype: ImportHistoryQueryDto });

  it('applies page 1 and limit 10 when absent', async () => {
    await expect(run({})).resolves.toMatchObject({ page: 1, limit: 10 });
  });

  it('accepts page and limit within bounds, coercing query strings', async () => {
    await expect(run({ page: '3', limit: '100' })).resolves.toMatchObject({
      page: 3,
      limit: 100,
    });
  });

  it('rejects a limit above 100 instead of silently clamping it', async () => {
    await expect(run({ limit: '101' })).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining(['limit must not be greater than 100']),
      },
    });
  });

  it('rejects page below 1', async () => {
    await expect(run({ page: '0' })).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining(['page must not be less than 1']),
      },
    });
  });

  it('rejects a non-integer limit', async () => {
    await expect(run({ limit: 'abc' })).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining(['limit must be an integer number']),
      },
    });
  });

  it('rejects unknown query keys', async () => {
    await expect(run({ organization_id: 'x' })).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          'property organization_id should not exist',
        ]),
      },
    });
  });
});
