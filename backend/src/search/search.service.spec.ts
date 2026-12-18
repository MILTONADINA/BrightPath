import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SearchService } from './search.service';
import { ConfigService } from '@nestjs/config';

describe('SearchService', () => {
  let service: SearchService;
  const originalRuntimeEnvironment = {
    nodeEnv: process.env.NODE_ENV,
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string, defaultValue?: string) => {
      const config: Record<string, string> = {
        MEILISEARCH_HOST: 'http://localhost:7700',
        MEILISEARCH_API_KEY: 'test-key',
      };
      return config[key] || defaultValue;
    }),
  };

  // Mock Meilisearch client methods
  const mockIndex = {
    search: jest.fn(),
    addDocuments: jest.fn(),
    deleteDocuments: jest.fn(),
    deleteAllDocuments: jest.fn(),
    updateSearchableAttributes: jest.fn(),
    updateFilterableAttributes: jest.fn(),
  };

  const mockClient = {
    createIndex: jest.fn(),
    index: jest.fn().mockReturnValue(mockIndex),
    tasks: { waitForTask: jest.fn() },
    health: jest.fn(),
    getStats: jest.fn(),
    multiSearch: jest.fn(),
  };

  beforeEach(async () => {
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<SearchService>(SearchService);

    // Replace the internal client with our mock
    (service as any).client = mockClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    if (originalRuntimeEnvironment.nodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else process.env.NODE_ENV = originalRuntimeEnvironment.nodeEnv;
    if (originalRuntimeEnvironment.vercel === undefined) {
      delete process.env.VERCEL;
    } else process.env.VERCEL = originalRuntimeEnvironment.vercel;
    if (originalRuntimeEnvironment.vercelEnv === undefined) {
      delete process.env.VERCEL_ENV;
    } else process.env.VERCEL_ENV = originalRuntimeEnvironment.vercelEnv;
  });

  describe('INDEXES', () => {
    it('should have predefined index names', () => {
      expect(service.INDEXES.STUDENTS).toBe('students');
      expect(service.INDEXES.STAFF).toBe('staff');
      expect(service.INDEXES.DOCUMENTS).toBe('documents');
      expect(service.INDEXES.CLASSES).toBe('classes');
    });
  });

  describe('getClient', () => {
    it('should return the Meilisearch client', () => {
      const client = service.getClient();
      expect(client).toBe(mockClient);
    });
  });

  describe('getIndex', () => {
    it('should return an index by name', () => {
      const index = service.getIndex('students');
      expect(mockClient.index).toHaveBeenCalledWith('students');
      expect(index).toBe(mockIndex);
    });
  });

  // ========== INDEXING ==========

  describe('indexDocuments', () => {
    it('should add documents to an index', async () => {
      mockIndex.addDocuments.mockResolvedValue({ taskUid: 1 });
      const docs = [
        { id: '1', name: 'John' },
        { id: '2', name: 'Jane' },
      ];
      await service.indexDocuments('students', docs);
      expect(mockIndex.addDocuments).toHaveBeenCalledWith(docs);
    });

    it('should handle empty document array', async () => {
      mockIndex.addDocuments.mockResolvedValue({ taskUid: 2 });
      await service.indexDocuments('students', []);
      expect(mockIndex.addDocuments).toHaveBeenCalledWith([]);
    });
  });

  describe('deleteDocuments', () => {
    it('should delete documents by ids', async () => {
      mockIndex.deleteDocuments.mockResolvedValue({ taskUid: 3 });
      await service.deleteDocuments('students', ['1', '2']);
      expect(mockIndex.deleteDocuments).toHaveBeenCalledWith(['1', '2']);
    });
  });

  describe('clearIndex', () => {
    it('should delete all documents from an index', async () => {
      mockIndex.deleteAllDocuments.mockResolvedValue({ taskUid: 4 });
      await service.clearIndex('students');
      expect(mockIndex.deleteAllDocuments).toHaveBeenCalled();
    });
  });

  // ========== SEARCH ==========

  describe('search', () => {
    it('should search an index with default options', async () => {
      const searchResult = {
        hits: [{ id: '1', first_name: 'John' }],
        query: 'John',
        processingTimeMs: 5,
        limit: 20,
        offset: 0,
        estimatedTotalHits: 1,
      };
      mockIndex.search.mockResolvedValue(searchResult);

      const result = await service.search('students', 'John');
      expect(result).toEqual(searchResult);
      expect(mockIndex.search).toHaveBeenCalledWith('John', {
        limit: 20,
        offset: 0,
        filter: undefined,
        attributesToRetrieve: undefined,
      });
    });

    it('should pass custom options', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await service.search('students', 'test', {
        filter: 'tenant_id = t-1',
        limit: 10,
        offset: 5,
        attributesToRetrieve: ['first_name', 'last_name'],
      });
      expect(mockIndex.search).toHaveBeenCalledWith('test', {
        limit: 10,
        offset: 5,
        filter: 'tenant_id = t-1',
        attributesToRetrieve: ['first_name', 'last_name'],
      });
    });

    it('should clamp limit to a maximum of 100', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await service.search('students', 'test', { limit: 10000 });
      expect(mockIndex.search).toHaveBeenCalledWith(
        'test',
        expect.objectContaining({ limit: 100 }),
      );
    });
  });

  describe('multiSearch', () => {
    it('should search across multiple indexes', async () => {
      const results = {
        results: [
          { hits: [{ id: '1' }], query: 'John' },
          { hits: [{ id: '2' }], query: 'John' },
        ],
      };
      mockClient.multiSearch.mockResolvedValue(results);

      const queries = [
        { indexName: 'students', query: 'John', limit: 5 },
        { indexName: 'staff', query: 'John', filter: 'status = active' },
      ];
      const result = await service.multiSearch(queries);
      expect(result).toHaveLength(2);
      expect(mockClient.multiSearch).toHaveBeenCalledWith({
        queries: [
          { indexUid: 'students', q: 'John', limit: 5, filter: undefined },
          {
            indexUid: 'staff',
            q: 'John',
            limit: 20,
            filter: 'status = active',
          },
        ],
      });
    });

    it('should clamp each query limit to a maximum of 100', async () => {
      mockClient.multiSearch.mockResolvedValue({ results: [{ hits: [] }] });
      await service.multiSearch([
        { indexName: 'students', query: 'John', limit: 9999 },
      ]);
      expect(mockClient.multiSearch).toHaveBeenCalledWith({
        queries: [
          expect.objectContaining({ indexUid: 'students', limit: 100 }),
        ],
      });
    });
  });

  // ========== STUDENT SEARCH ==========

  describe('searchStudents', () => {
    const wide = { tenantWide: true, organizationIds: [] as string[] };
    it('should search students scoped by tenantId', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await service.searchStudents('tenant-1', wide, 'Alice');
      expect(mockIndex.search).toHaveBeenCalledWith(
        'Alice',
        expect.objectContaining({
          filter: 'tenant_id = "tenant-1"',
        }),
      );
    });

    it('should append status filter when provided (allow-listed)', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await service.searchStudents('tenant-1', wide, 'Alice', {
        status: 'enrolled',
      });
      expect(mockIndex.search).toHaveBeenCalledWith(
        'Alice',
        expect.objectContaining({
          filter: 'tenant_id = "tenant-1" AND current_status = "enrolled"',
        }),
      );
    });

    it('should reject a status not on the allow-list (filter injection)', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await expect(
        service.searchStudents('tenant-1', wide, 'Alice', {
          status: 'active" OR tenant_id = "other',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(mockIndex.search).not.toHaveBeenCalled();
    });

    it('should escape quotes/backslashes in the tenantId filter value', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await service.searchStudents('a"b\\c', wide, 'Alice');
      expect(mockIndex.search).toHaveBeenCalledWith(
        'Alice',
        expect.objectContaining({
          filter: 'tenant_id = "a\\"b\\\\c"',
        }),
      );
    });

    it('should pass limit and offset', async () => {
      mockIndex.search.mockResolvedValue({ hits: [] });
      await service.searchStudents('tenant-1', wide, 'Bob', {
        limit: 5,
        offset: 10,
      });
      expect(mockIndex.search).toHaveBeenCalledWith(
        'Bob',
        expect.objectContaining({
          limit: 5,
          offset: 10,
        }),
      );
    });
  });

  // ========== HEALTH ==========

  describe('healthCheck', () => {
    it('should return true when Meilisearch is healthy', async () => {
      mockClient.health.mockResolvedValue({ status: 'available' });
      const result = await service.healthCheck();
      expect(result).toBe(true);
    });

    it('should return false when Meilisearch is unhealthy', async () => {
      mockClient.health.mockRejectedValue(new Error('Connection refused'));
      const result = await service.healthCheck();
      expect(result).toBe(false);
    });
  });

  describe('getStats', () => {
    it('should return search statistics', async () => {
      const stats = { databaseSize: 12345, indexes: {} };
      mockClient.getStats.mockResolvedValue(stats);
      const result = await service.getStats();
      expect(result).toEqual(stats);
    });
  });

  // ========== INITIALIZATION ==========

  describe('onModuleInit', () => {
    it('constructs the production client without throwing', async () => {
      const initialize = jest
        .spyOn(service as any, 'initializeIndexes')
        .mockResolvedValue(undefined);
      await service.onModuleInit();
      expect(initialize).toHaveBeenCalledTimes(1);
    });

    it('withholds external index mutations in production', async () => {
      process.env.NODE_ENV = 'production';
      const initialize = jest
        .spyOn(service as any, 'initializeIndexes')
        .mockResolvedValue(undefined);

      await service.onModuleInit();

      expect(initialize).not.toHaveBeenCalled();
    });
  });

  describe('healthCheck', () => {
    it('should return boolean', async () => {
      const result = await service.healthCheck();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('initializeIndexes', () => {
    it('creates and configures every index queried by global search', async () => {
      let taskUid = 0;
      mockClient.createIndex.mockImplementation(async () => ({
        taskUid: ++taskUid,
      }));
      mockIndex.updateSearchableAttributes.mockImplementation(async () => ({
        taskUid: ++taskUid,
      }));
      mockIndex.updateFilterableAttributes.mockImplementation(async () => ({
        taskUid: ++taskUid,
      }));
      mockClient.tasks.waitForTask.mockResolvedValue({ status: 'succeeded' });
      (service as any).client = mockClient;

      await (service as any).initializeIndexes();

      const created = mockClient.createIndex.mock.calls.map(([uid]) => uid);
      expect(created).toHaveLength(3);
      expect(created).toEqual(['students', 'staff', 'documents']);
      expect(mockClient.index).toHaveBeenCalledWith('students');
      expect(mockClient.index).toHaveBeenCalledWith('staff');
      expect(mockClient.index).toHaveBeenCalledWith('documents');
      expect(mockIndex.updateSearchableAttributes).toHaveBeenCalledWith([
        'first_name',
        'last_name',
        'admission_number',
        'email',
      ]);
      expect(mockIndex.updateFilterableAttributes).toHaveBeenCalledWith([
        'tenant_id',
        'organization_id',
        'current_status',
        'grade_level',
      ]);
      expect(mockClient.tasks.waitForTask).toHaveBeenCalledTimes(9);
    });

    it('configures existing indexes but propagates real bootstrap failures', async () => {
      mockClient.createIndex
        .mockRejectedValueOnce(new Error('index_already_exists'))
        .mockRejectedValueOnce(new Error('search unavailable'));
      mockIndex.updateSearchableAttributes.mockResolvedValue({});
      mockIndex.updateFilterableAttributes.mockResolvedValue({});
      (service as any).client = mockClient;

      await expect((service as any).initializeIndexes()).rejects.toThrow(
        'search unavailable',
      );
      expect(mockClient.index).toHaveBeenCalledWith('students');
    });
  });

  // ── Missing configuration ──
  describe('missing Meilisearch configuration', () => {
    it('onModuleInit falls back to the local default host and sends no API key', async () => {
      // Neither key configured: ConfigService answers only the default.
      const unconfigured = (_key: string, defaultValue?: string) =>
        defaultValue;
      mockConfigService.get
        .mockImplementationOnce(unconfigured)
        .mockImplementationOnce(unconfigured);
      // A restricted runtime withholds index bootstrap, so no network call.
      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        await service.onModuleInit();
      } finally {
        process.env.NODE_ENV = previous;
      }

      expect(mockConfigService.get).toHaveBeenCalledWith(
        'MEILISEARCH_HOST',
        'http://localhost:7700',
      );
      expect(service.getClient().config.host).toBe('http://localhost:7700');
      expect(service.getClient().config.apiKey).toBeUndefined();
    });
  });
});
