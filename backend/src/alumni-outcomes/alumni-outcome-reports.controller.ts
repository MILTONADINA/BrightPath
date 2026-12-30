import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ALUMNI_OUTCOMES_CAPABILITIES as CAP } from '../common/capabilities/alumni-outcomes.capabilities';
import {
  AlumniOutcomesActivationGuard,
  AlumniOutcomesOperation,
} from './alumni-outcomes-activation.guard';
import { resolveAlumniOutcomesContext } from './alumni-outcomes-scope.helper';
import { ALUMNI_REPORT_THROTTLE } from './alumni-report-differencing.helper';
import { AlumniEmploymentOutcomesService } from './alumni-employment-outcomes.service';
import { AlumniGeographyService } from './alumni-geography.service';
import {
  AlumniOutcomesEmploymentQueryDto,
  AlumniOutcomesFreezeCohortDto,
} from './dto/alumni-outcomes-employment.dto';
import { AlumniOutcomesGeographyQueryDto } from './dto/alumni-outcomes-geography.dto';
import {
  AlumniOutcomesEmploymentReportDto,
  AlumniOutcomesGeographyProjectionDto,
} from './dto/alumni-outcomes-response.dto';
import { AlumniOutcomesCohortFrozenDto } from './dto/alumni-outcomes-command-response.dto';

@ApiTags('Alumni Outcomes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED or not found' })
@Controller('alumni/outcomes')
@UseGuards(SupabaseGuard, RolesGuard, AlumniOutcomesActivationGuard)
export class AlumniOutcomeReportsController {
  constructor(
    private readonly employment: AlumniEmploymentOutcomesService,
    private readonly geography: AlumniGeographyService,
  ) {}

  @Post('cohorts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0727-001',
    capability: CAP.COHORT_FREEZE,
  })
  @ApiOperation({
    summary: 'Freeze an exact research or regulatory cohort (FR-003)',
  })
  @ApiResponse({
    status: 201,
    type: AlumniOutcomesCohortFrozenDto,
    description: 'Cohort frozen; no person ids stored',
  })
  freezeCohort(
    @Body() dto: AlumniOutcomesFreezeCohortDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = resolveAlumniOutcomesContext(req, dto.organization_id);
    return this.employment.freezeCohort(ctx, dto);
  }

  @Get('employment')
  @Throttle(ALUMNI_REPORT_THROTTLE)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0727-001',
    capability: CAP.EMPLOYMENT_REPORT_READ,
  })
  @ApiOperation({
    summary:
      'Employment report: nonrespondents in the denominator and shown separately; salary suppressed',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-principal report budget exceeded',
  })
  @ApiOkResponse({ type: AlumniOutcomesEmploymentReportDto })
  employmentReport(
    @Query() query: AlumniOutcomesEmploymentQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesEmploymentReportDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.employment.employmentReport(ctx, query);
  }

  @Get('geography')
  @Throttle(ALUMNI_REPORT_THROTTLE)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @AlumniOutcomesOperation({
    row: 'BP-BLUEPRINT-0728-001',
    capability: CAP.GEOGRAPHY_READ,
  })
  @ApiOperation({
    summary:
      'Coarse geography projection; finer precision refused; minimum cohort applied',
  })
  @ApiTooManyRequestsResponse({
    description: 'Per-principal report budget exceeded',
  })
  @ApiOkResponse({ type: AlumniOutcomesGeographyProjectionDto })
  geographyProjection(
    @Query() query: AlumniOutcomesGeographyQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniOutcomesGeographyProjectionDto> {
    const ctx = resolveAlumniOutcomesContext(req, query.organization_id);
    return this.geography.project(ctx, query);
  }
}
