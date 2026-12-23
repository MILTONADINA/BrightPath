import {
  Injectable,
  OnModuleInit,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MeiliSearch, Index } from 'meilisearch';
import { initializeSearchIndexes } from './search-index-bootstrap.helper';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  scopedGlobalSearch,
  scopedStudentSearch,
} from './search-school-scope.helper';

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
  private client?: MeiliSearch;

  readonly INDEXES = {
    STUDENTS: 'students',
    STAFF: 'staff',
    DOCUMENTS: 'documents',
    CLASSES: 'classes',
  } as const;

  /** Maximum hits Meilisearch is ever asked to return in one request. */
  private static readonly MAX_LIMIT = 100;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    const host = this.configService.get<string>('MEILISEARCH_HOST')?.trim();
    const apiKey = this.configService
      .get<string>('MEILISEARCH_API_KEY')
      ?.trim();
    if (!host || !apiKey) {
      this.client = undefined;
      return;
    }

    this.client = new MeiliSearch({ host, apiKey });
    this.logger.log('Meilisearch client initialized');

    // Index creation/settings updates are external provider mutations, not
    // harmless client initialization. While no production profile is approved,
    // INV-AUTHZ-028 requires those mutations to stay behind the same release
    // boundary as HTTP work. A future accepted release envelope must move this
    // into an explicitly catalogued, fenced control-plane operation.
    if (isReleaseRestrictedRuntime(process.env)) {
      this.logger.warn(
        'Meilisearch index bootstrap withheld: release authority is unavailable',
      );
      return;
    }

    await this.initializeIndexes();
  }

  private async initializeIndexes() {
    await initializeSearchIndexes(this.getClient(), this.INDEXES);
    this.logger.log('Search indexes initialized');
  }

  getClient(): MeiliSearch {
    if (!this.client) {
      throw new ServiceUnavailableException({
        code: 'SEARCH_NOT_CONFIGURED',
        message: 'SEARCH_NOT_CONFIGURED',
      });
    }
    return this.client;
  }

  getIndex(indexName: string): Index {
    return this.getClient().index(indexName);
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
      limit: Math.min(options?.limit ?? 20, SearchService.MAX_LIMIT),
      offset: options?.offset || 0,
      filter: options?.filter,
      attributesToRetrieve: options?.attributesToRetrieve,
    });
    return result;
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
      limit: q.limit ? Math.min(q.limit, SearchService.MAX_LIMIT) : 20,
      filter: q.filter,
    }));
    const results = await this.getClient().multiSearch({ queries: searches });
    return results.results as SearchResult[];
  }

  searchStudents(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: string,
    options?: { status?: string; limit?: number; offset?: number },
  ): Promise<SearchResult> {
    return scopedStudentSearch(this, tenantId, scope, query, options);
  }

  /** Students, staff and documents of the caller's tenant and schools only (INV-AUTHZ-054). */
  globalSearch(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: string,
    limit: number,
  ) {
    return scopedGlobalSearch(this, tenantId, scope, query, limit);
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.getClient().health();
      return true;
    } catch {
      return false;
    }
  }

  async getStats() {
    return await this.getClient().getStats();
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
