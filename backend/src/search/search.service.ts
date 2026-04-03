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
 * Search Service - Meilisearch client for full-text search
 */
@Injectable()
export class SearchService implements OnModuleInit {
  private readonly logger = new Logger(SearchService.name);
  private client!: MeiliSearch;

  // Index names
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

    // Create indexes if they don't exist
    await this.initializeIndexes();
  }

  private async initializeIndexes() {
    try {
      // Create index for students
      await this.client.createIndex(this.INDEXES.STUDENTS, {
        primaryKey: 'id',
      });

      // Configure searchable attributes
      await this.client
        .index(this.INDEXES.STUDENTS)
        .updateSearchableAttributes([
          'first_name',
          'last_name',
          'admission_number',
          'email',
        ]);

      // Configure filterable attributes
      await this.client
        .index(this.INDEXES.STUDENTS)
        .updateFilterableAttributes([
          'tenant_id',
          'current_status',
          'grade_level',
        ]);

      this.logger.log('Search indexes initialized');
    } catch {
      // Indexes might already exist
      this.logger.log('Search indexes already exist or setup complete');
    }
  }

  /**
   * Get Meilisearch client
   */
  getClient(): MeiliSearch {
    return this.client;
  }

  /**
   * Get index by name
   */
  getIndex(indexName: string): Index {
    return this.client.index(indexName);
  }

  // ==================== Indexing Methods ====================

  /**
   * Add or update documents in an index
   */
  async indexDocuments(
    indexName: string,
    documents: Record<string, unknown>[],
  ): Promise<void> {
    const index = this.getIndex(indexName);
    await index.addDocuments(documents);
    this.logger.log(`Indexed ${documents.length} documents to ${indexName}`);
  }

  /**
   * Delete documents from an index
   */
  async deleteDocuments(indexName: string, ids: string[]): Promise<void> {
    const index = this.getIndex(indexName);
    await index.deleteDocuments(ids);
    this.logger.log(`Deleted ${ids.length} documents from ${indexName}`);
  }

  /**
   * Clear all documents from an index
   */
  async clearIndex(indexName: string): Promise<void> {
    const index = this.getIndex(indexName);
    await index.deleteAllDocuments();
    this.logger.log(`Cleared all documents from ${indexName}`);
  }

  // ==================== Search Methods ====================

  /**
   * Search across an index
   */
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

  /**
   * Multi-index search
   */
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

  // ==================== Student Search ====================

  /**
   * Search students
   */
  async searchStudents(
    tenantId: string,
    query: string,
    options?: {
      status?: string;
      limit?: number;
      offset?: number;
    },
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

  // ==================== Health Check ====================

  /**
   * Check Meilisearch health
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.health();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get search stats
   */
  async getStats() {
    return await this.client.getStats();
  }
}
