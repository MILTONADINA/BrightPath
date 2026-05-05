import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MeiliSearch, Index } from 'meilisearch';

export interface SearchResult {
  hits: Record<string, unknown>[];
  query: string;
  processingTimeMs: number;
  limit: number;
  offset: number;
  estimatedTotalHits: number;
}

/**
 * Search Service - Meilisearch client for full-text search.
 * Indexing helpers live in SearchIndexingService.
 */
@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private client!: MeiliSearch;

  readonly INDEXES = {
    STUDENTS: 'students',
    STAFF: 'staff',
    DOCUMENTS: 'documents',
    CLASSES: 'classes',
  } as const;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    const host = this.configService.get<string>(
      'MEILISEARCH_HOST',
      'http://localhost:7700',
    );
    const apiKey = this.configService.get<string>('MEILISEARCH_API_KEY');

    this.client = new MeiliSearch({ host, apiKey });
    this.logger.log(`Meilisearch client initialized: ${host}`);

    await this.initializeIndexes();
  }

  private async initializeIndexes() {
    try {
      await this.client.createIndex(this.INDEXES.STUDENTS, {
        primaryKey: 'id',
      });
      await this.client
        .index(this.INDEXES.STUDENTS)
        .updateSearchableAttributes([
          'first_name',
          'last_name',
          'admission_number',
          'email',
        ]);
      await this.client
        .index(this.INDEXES.STUDENTS)
        .updateFilterableAttributes([
          'tenant_id',
          'current_status',
          'grade_level',
        ]);
      this.logger.log('Search indexes initialized');
    } catch {
      this.logger.log('Search indexes already exist or setup complete');
    }
  }

  getClient(): MeiliSearch {
    return this.client;
  }

  getIndex(indexName: string): Index {
    return this.client.index(indexName);
  }

  async search(
    indexName: string,
    query: string,
    options?: {
      filter?: string;
      limit?: number;
      offset?: number;
      attributesToRetrieve?: string[];
    },
  ): Promise<SearchResult> {
    const index = this.getIndex(indexName);
    const result = await index.search(query, {
      limit: options?.limit || 20,
      offset: options?.offset || 0,
      filter: options?.filter,
      attributesToRetrieve: options?.attributesToRetrieve,
    });
    return result as SearchResult;
  }

  async multiSearch(
    queries: Array<{
      indexName: string;
      query: string;
      filter?: string;
      limit?: number;
    }>,
  ): Promise<SearchResult[]> {
    const searches = queries.map((q) => ({
      indexUid: q.indexName,
      q: q.query,
      limit: q.limit || 20,
      filter: q.filter,
    }));
    const results = await this.client.multiSearch({ queries: searches });
    return results.results as SearchResult[];
  }

  async searchStudents(
    tenantId: string,
    query: string,
    options?: { status?: string; limit?: number; offset?: number },
  ): Promise<SearchResult> {
    let filter = `tenant_id = ${tenantId}`;
    if (options?.status) {
      filter += ` AND current_status = ${options.status}`;
    }
    return this.search(this.INDEXES.STUDENTS, query, {
      filter,
      limit: options?.limit,
      offset: options?.offset,
    });
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.client.health();
      return true;
    } catch {
      return false;
    }
  }

  async getStats() {
    return await this.client.getStats();
  }

  // ── Indexing delegate helpers (consumed by SearchIndexingService) ──

  async indexDocuments(
    indexName: string,
    documents: Record<string, unknown>[],
  ): Promise<void> {
    const index = this.getIndex(indexName);
    await index.addDocuments(documents);
    this.logger.log(`Indexed ${documents.length} documents to ${indexName}`);
  }

  async deleteDocuments(indexName: string, ids: string[]): Promise<void> {
    const index = this.getIndex(indexName);
    await index.deleteDocuments(ids);
    this.logger.log(`Deleted ${ids.length} documents from ${indexName}`);
  }

  async clearIndex(indexName: string): Promise<void> {
    const index = this.getIndex(indexName);
    await index.deleteAllDocuments();
    this.logger.log(`Cleared all documents from ${indexName}`);
  }
}
