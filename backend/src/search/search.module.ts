import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SearchService } from './search.service';
import { SearchIndexingService } from './search-indexing.service';
import { SearchController } from './search.controller';
import { StudentIndexer } from './indexers/student.indexer';

/**
 * Search Module - Meilisearch integration for full-text search
 */
@Global()
@Module({
  imports: [ConfigModule],
  controllers: [SearchController],
  providers: [SearchService, SearchIndexingService, StudentIndexer],
  exports: [SearchService],
})
export class SearchModule {}
