import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { SearchService } from './search.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

/**
 * Search Controller - API endpoints for search functionality
 */
@Controller('search')
@UseGuards(SupabaseGuard, RolesGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * Global search across all entities
   */
  @Get()
  async globalSearch(
    @Query('q') query: string,
    @Query('tenantId') tenantId: string,
    @Query('limit') limit?: number,
  ) {
    // Search across multiple indexes
    const results = await this.searchService.multiSearch([
      {
        indexName: this.searchService.INDEXES.STUDENTS,
        query,
        filter: `tenant_id = ${tenantId}`,
        limit: limit || 10,
      },
      {
        indexName: this.searchService.INDEXES.STAFF,
        query,
        filter: `tenant_id = ${tenantId}`,
        limit: limit || 10,
      },
      {
        indexName: this.searchService.INDEXES.DOCUMENTS,
        query,
        filter: `tenant_id = ${tenantId}`,
        limit: limit || 10,
      },
    ]);

    return {
      query,
      results: {
        students: results[0],
        staff: results[1],
        documents: results[2],
      },
    };
  }

  /**
   * Search students specifically
   */
  @Get('students')
  async searchStudents(
    @Query('q') query: string,
    @Query('tenantId') tenantId: string,
    @Query('status') status?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    return this.searchService.searchStudents(tenantId, query, {
      status,
      limit: limit ? parseInt(limit.toString()) : undefined,
      offset: offset ? parseInt(offset.toString()) : undefined,
    });
  }

  /**
   * Get search statistics
   */
  @Get('stats')
  async getStats() {
    return this.searchService.getStats();
  }

  /**
   * Health check
   */
  @Get('health')
  async health() {
    const isHealthy = await this.searchService.healthCheck();
    return { status: isHealthy ? 'ok' : 'error' };
  }
}
