import { Injectable, Logger } from '@nestjs/common';
import { SearchService } from './search.service';

/**
 * SearchIndexingService — indexing/deletion/clear operations split from SearchService.
 */
@Injectable()
export class SearchIndexingService {
  private readonly logger = new Logger(SearchIndexingService.name);

  constructor(private readonly searchService: SearchService) {}

  async indexDocuments(
    indexName: string,
    documents: Record<string, unknown>[],
  ): Promise<void> {
    const index = this.searchService.getIndex(indexName);
    await index.addDocuments(documents);
    this.logger.log(`Indexed ${documents.length} documents to ${indexName}`);
  }

  async deleteDocuments(indexName: string, ids: string[]): Promise<void> {
    const index = this.searchService.getIndex(indexName);
    await index.deleteDocuments(ids);
    this.logger.log(`Deleted ${ids.length} documents from ${indexName}`);
  }

  async clearIndex(indexName: string): Promise<void> {
    const index = this.searchService.getIndex(indexName);
    await index.deleteAllDocuments();
    this.logger.log(`Cleared all documents from ${indexName}`);
  }
}
