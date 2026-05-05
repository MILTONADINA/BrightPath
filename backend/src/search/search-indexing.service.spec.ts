import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { SearchService } from './search.service';
import { SearchIndexingService } from './search-indexing.service';

describe('SearchIndexingService', () => {
  let service: SearchIndexingService;
  let mockIndex: {
    addDocuments: jest.Mock;
    deleteDocuments: jest.Mock;
    deleteAllDocuments: jest.Mock;
  };
  let mockSearch: { getIndex: jest.Mock };
  let logSpy: jest.SpyInstance;

  beforeEach(async () => {
    mockIndex = {
      addDocuments: jest.fn().mockResolvedValue(undefined),
      deleteDocuments: jest.fn().mockResolvedValue(undefined),
      deleteAllDocuments: jest.fn().mockResolvedValue(undefined),
    };
    mockSearch = { getIndex: jest.fn().mockReturnValue(mockIndex) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SearchIndexingService,
        { provide: SearchService, useValue: mockSearch },
      ],
    }).compile();

    service = module.get(SearchIndexingService);
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    logSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('indexDocuments', () => {
    it('resolves index by name and forwards documents', async () => {
      const docs = [
        { id: '1', name: 'Ada' },
        { id: '2', name: 'Grace' },
      ];
      await service.indexDocuments('students', docs);

      expect(mockSearch.getIndex).toHaveBeenCalledWith('students');
      expect(mockIndex.addDocuments).toHaveBeenCalledWith(docs);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Indexed 2 documents to students'),
      );
    });

    it('handles empty document list', async () => {
      await service.indexDocuments('students', []);
      expect(mockIndex.addDocuments).toHaveBeenCalledWith([]);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Indexed 0 documents'),
      );
    });

    it('propagates index addDocuments errors', async () => {
      mockIndex.addDocuments.mockRejectedValueOnce(new Error('index full'));
      await expect(
        service.indexDocuments('students', [{ id: '1' }]),
      ).rejects.toThrow('index full');
    });
  });

  describe('deleteDocuments', () => {
    it('forwards id list to index.deleteDocuments', async () => {
      const ids = ['1', '2', '3'];
      await service.deleteDocuments('students', ids);

      expect(mockSearch.getIndex).toHaveBeenCalledWith('students');
      expect(mockIndex.deleteDocuments).toHaveBeenCalledWith(ids);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Deleted 3 documents from students'),
      );
    });

    it('handles empty id list', async () => {
      await service.deleteDocuments('students', []);
      expect(mockIndex.deleteDocuments).toHaveBeenCalledWith([]);
    });

    it('propagates errors from index.deleteDocuments', async () => {
      mockIndex.deleteDocuments.mockRejectedValueOnce(new Error('not found'));
      await expect(service.deleteDocuments('s', ['1'])).rejects.toThrow(
        'not found',
      );
    });
  });

  describe('clearIndex', () => {
    it('calls deleteAllDocuments on the resolved index', async () => {
      await service.clearIndex('students');
      expect(mockSearch.getIndex).toHaveBeenCalledWith('students');
      expect(mockIndex.deleteAllDocuments).toHaveBeenCalledTimes(1);
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Cleared all documents from students'),
      );
    });

    it('propagates clear errors', async () => {
      mockIndex.deleteAllDocuments.mockRejectedValueOnce(new Error('locked'));
      await expect(service.clearIndex('students')).rejects.toThrow('locked');
    });
  });
});
