import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import { RecordBoundaryStatementCohortService } from './statement-cohort.service';
import {
  RecordBoundaryStatementExportDto,
  RecordBoundaryStatementExportResponseDto,
  RecordBoundaryStatementPageQueryDto,
  RecordBoundaryStatementPageResponseDto,
} from './dto/finance-statement-cohort.dto';

/**
 * Row 41 (BP-STATEMENT-VIEW-001), docs/product/owner-decisions/
 * OWNER_DECISIONS_2026-10-07.md:699 (role names are labels; authority is per
 * catalogued operation): the page is decided by the caller's current school grant of
 * BP-STATEMENT-VIEW-001 through SchoolCapabilityGuard, which sets a
 * school-only organization scope (never tenantWide), so the statement
 * snapshot always carries an explicit school predicate. A role label grants
 * nothing here. Export is a separate capability whose grant (OWNER-GRANT-001)
 * is undecided, so it declares no role and RolesGuard refuses every caller.
 */
export const STATEMENT_VIEW_CAPABILITY = 'BP-STATEMENT-VIEW-001' as const;

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/statements')
@UseGuards(SupabaseGuard)
export class RecordBoundaryStatementCohortController {
  constructor(
    private readonly statements: RecordBoundaryStatementCohortService,
  ) {}

  @Get(':studentId')
  @UseGuards(SchoolCapabilityGuard)
  @SchoolCapability(STATEMENT_VIEW_CAPABILITY)
  @Throttle({ long: { ttl: 60_000, limit: 120 } })
  @ApiOperation({
    summary:
      'One keyset page of an as-of statement cohort with cohort-wide per-currency totals (FR-033)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOkResponse({ type: RecordBoundaryStatementPageResponseDto })
  @ApiConflictResponse({ description: 'FINANCE.STATEMENT.COHORT_STALE' })
  page(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query() query: RecordBoundaryStatementPageQueryDto,
  ) {
    return this.statements.page(
      requestTenantId(req),
      studentId,
      requestRoleScope(req),
      query,
    );
  }

  @Post(':studentId/exports')
  @HttpCode(200)
  @UseGuards(RolesGuard)
  @Roles()
  @Throttle({ long: { ttl: 3_600_000, limit: 5 } })
  @ApiOperation({
    summary:
      'Export the complete filtered as-of cohort; totals agree exactly with every page of the same cohort (FR-033)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOkResponse({ type: RecordBoundaryStatementExportResponseDto })
  @ApiConflictResponse({ description: 'FINANCE.STATEMENT.COHORT_STALE' })
  export(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: RecordBoundaryStatementExportDto,
  ) {
    return this.statements.export(
      requestActorId(req),
      requestTenantId(req),
      studentId,
      requestRoleScope(req),
      dto,
    );
  }
}
