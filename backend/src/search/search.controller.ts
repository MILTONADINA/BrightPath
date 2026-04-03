import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SearchService } from './search.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Search Controller - API endpoints for search functionality
 */
@ApiTags('Search')
@ApiBearerAuth('supabase-jwt')
@Controller('search')
@UseGuards(SupabaseGuard, RolesGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * Global search across all entities
   */
  @ApiOperation({ summary: 'Global search across resources' })
  @ApiResponse({ status: 200, description: 'Global search across resources' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @SkipRoles() // Any authenticated user can search within their tenant
  @ApiOperation({ summary: 'Global search across all entities' })
  async globalSearch(
    @Request() req: AuthenticatedRequest,
    @Query('q') query: string,
    @Query('limit') limit?: number,
  ) {
    // tenantId is always taken from the verified JWT — never from query params
    const tenantId = req.user?.tenant_id;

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
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Search students' })
  async searchStudents(
    @Request() req: AuthenticatedRequest,
    @Query('q') query: string,
    @Query('status') status?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    // tenantId is always taken from the verified JWT — never from query params
    const tenantId = req.user?.tenant_id;
    return this.searchService.searchStudents(tenantId ?? '', query, {
      status,
      limit: limit ? parseInt(limit.toString()) : undefined,
      offset: offset ? parseInt(offset.toString()) : undefined,
    });
  }

  /**
   * Get search statistics
   */
  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Get search statistics' })
  async getStats() {
    return this.searchService.getStats();
  }

  /**
   * Health check
   */
  @Get('health')
  @Roles(UserRole.ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Search service health check' })
  async health() {
    const isHealthy = await this.searchService.healthCheck();
    return { status: isHealthy ? 'ok' : 'error' };
  }
}
