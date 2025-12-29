import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { StudentIndexer } from './indexers/student.indexer';

/**
 * Search Module - Meilisearch integration for full-text search
 */
@Global()
@Module({
  imports: [ConfigModule],
  controllers: [SearchController],
  providers: [SearchService, StudentIndexer],
  exports: [SearchService],
})
export class SearchModule {}
