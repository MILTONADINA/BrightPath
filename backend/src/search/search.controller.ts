import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { SearchService } from './search.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { AbuseBudget } from '../common/abuse-budget/abuse-budget.decorator';
import { SEARCH_QUERY_BUDGET } from '../common/abuse-budget/abuse-budget-routes.helper';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Search Controller - API endpoints for search functionality
 */
@ApiTags('Search')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('search')
@UseGuards(SupabaseGuard, RolesGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /**
   * Global search across all entities
   */
  // R69-04: the global index returns STUDENT/STAFF/DOCUMENT documents, and the
  // student docs carry name/email/admission_number (student.indexer). The
  // sibling GET /search/students restricts that exact data to staff roles, so
  // an auth-only @SkipRoles() here let a student/parent enumerate peer PII. Gate
  // it to the same roles (no client currently calls the global route).
  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @AbuseBudget(SEARCH_QUERY_BUDGET)
  @ApiOperation({ summary: 'Global search across all entities' })
  @ApiResponse({ status: 200, description: 'OK' })
  async globalSearch(
    @Request() req: AuthenticatedRequest,
    @Query('q') query: string,
    @Query('limit') limit?: number,
  ) {
    // tenantId is always taken from the verified JWT — never from query params.
    // Defense in depth (SEC-2): it is interpolated into Meilisearch filter
    // strings below, so assert it is a bare UUID — anything else cannot be a
    // legitimate tenant id and could act as a filter-injection primitive.
    const tenantId = requireTenantId(req.user?.tenant_id);
    if (!/^[0-9a-fA-F-]{36}$/.test(tenantId)) {
      throw new BadRequestException('Invalid tenant context');
    }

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
  @AbuseBudget(SEARCH_QUERY_BUDGET)
  @ApiOperation({ summary: 'Search students' })
  @ApiResponse({ status: 200, description: 'OK' })
  async searchStudents(
    @Request() req: AuthenticatedRequest,
    @Query('q') query: string,
    @Query('status') status?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    // tenantId is always taken from the verified JWT — never from query params.
    // Defense in depth (SEC-2): it is interpolated into Meilisearch filter
    // strings below, so assert it is a bare UUID — anything else cannot be a
    // legitimate tenant id and could act as a filter-injection primitive.
    const tenantId = req.user?.tenant_id;
    if (!tenantId || !/^[0-9a-fA-F-]{36}$/.test(tenantId)) {
      throw new BadRequestException('Invalid tenant context');
    }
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
  @Roles()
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
