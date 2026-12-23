import { ConfigService } from '@nestjs/config';
import { MeiliSearch } from 'meilisearch';
import { SearchService } from './search.service';

jest.mock('meilisearch', () => ({
  MeiliSearch: jest.fn(() => ({
    multiSearch: jest.fn(async () => ({ results: [] })),
    getStats: jest.fn(async () => ({ databaseSize: 0 })),
    health: jest.fn(async () => ({})),
  })),
}));

describe('F-008 optional search refuses at use', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { NODE_ENV: 'production' };
    jest.clearAllMocks();
  });
  afterEach(() => {
    process.env = original;
  });
  for (const name of ['MEILISEARCH_HOST', 'MEILISEARCH_API_KEY']) {
    it.each([undefined, '', ' \t '])(
      `refuses missing ${name} (%p) without constructing a client`,
      async (value) => {
        const service = new SearchService(
          new ConfigService({
            MEILISEARCH_HOST: 'http://search.test:7700',
            MEILISEARCH_API_KEY: 'test-key-1',
            [name]: value,
          }),
        );
        await service.onModuleInit();
        expect(MeiliSearch).not.toHaveBeenCalled();
        expect(() => service.getClient()).toThrow('SEARCH_NOT_CONFIGURED');
        expect(() => service.getIndex('students')).toThrow(
          'SEARCH_NOT_CONFIGURED',
        );
        await expect(service.search('students', 'x')).rejects.toMatchObject({
          status: 503,
        });
        await expect(service.multiSearch([])).rejects.toThrow(
          'SEARCH_NOT_CONFIGURED',
        );
        await expect(service.getStats()).rejects.toThrow(
          'SEARCH_NOT_CONFIGURED',
        );
        await expect(service.healthCheck()).resolves.toBe(false);
      },
    );
  }
  it('uses only the configured endpoint and credential', async () => {
    const service = new SearchService(
      new ConfigService({
        MEILISEARCH_HOST: 'http://search.test:7700',
        MEILISEARCH_API_KEY: 'test-key-1',
      }),
    );
    await service.onModuleInit();
    expect(MeiliSearch).toHaveBeenCalledWith({
      host: 'http://search.test:7700',
      apiKey: 'test-key-1',
    });
    await expect(service.multiSearch([])).resolves.toEqual([]);
    await expect(service.getStats()).resolves.toEqual({ databaseSize: 0 });
    await expect(service.healthCheck()).resolves.toBe(true);
  });
});
