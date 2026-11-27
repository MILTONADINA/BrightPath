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
import { Roles, UserRole } from '../../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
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
 * The read authority of the existing per-student statement
 * (FinanceStudentsController) — the page is a projection of the same data.
 * Export is a separate capability whose grant (OWNER-GRANT-001) is undecided,
 * so it declares no role and RolesGuard refuses every caller.
 */
const STATEMENT_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/statements')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundaryStatementCohortController {
  constructor(
    private readonly statements: RecordBoundaryStatementCohortService,
  ) {}

  @Get(':studentId')
  @Roles(...STATEMENT_READ_ROLES)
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
