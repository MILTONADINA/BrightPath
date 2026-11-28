import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AcademicPeriodQueryDto,
  CreateAcademicPeriodVersionDto,
} from './dto/tertiary-academic-period.dto';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityTertiaryAcademicPeriodVersionView,
  UniversityTertiaryAcademicPeriodWriteView,
} from './dto/university-tertiary-response.dto';

const PERIOD_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryAcademicPeriodController — FR-002 / BP-BLUEPRINT-0504-001.
 * Academic periods are effective-dated versions chosen by the institution, not
 * inferred from labels. Publishing a calendar date never publishes results.
 */
@ApiTags('Tertiary Academic Periods')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/academic-periods')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryAcademicPeriodController {
  constructor(
    private readonly service: UniversityAcademicPeriodService,
    private readonly reads: UniversityAcademicPeriodReadService,
  ) {}

  @Post('versions')
  @Roles(...PERIOD_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Append an effective-dated academic period version and publish its calendar (FR-002)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryAcademicPeriodWriteView,
    description: 'Version applied or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 409, description: 'Stale base or reused intent' })
  @ApiResponse({
    status: 422,
    description:
      'Model not selected, invalid timezone, missing or invalid date, invalid interval order or break outside term',
  })
  createVersion(
    @Body() dto: CreateAcademicPeriodVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createVersion(universityAuthorizationContext(req), dto);
  }

  @Get(':periodKey/versions')
  @Roles(...PERIOD_ROLES)
  @ApiOperation({
    summary:
      'List up to 100 versions of one academic period, oldest first (FR-002)',
  })
  @ApiResponse({
    status: 200,
    type: [UniversityTertiaryAcademicPeriodVersionView],
    description: 'Versions returned',
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  listVersions(
    @Param('periodKey') periodKey: string,
    @Query() query: AcademicPeriodQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.listVersions(
      universityAuthorizationContext(req),
      periodKey,
      query,
    );
  }

  @Get(':periodKey/effective')
  @Roles(...PERIOD_ROLES)
  @ApiOperation({
    summary:
      'Resolve the academic period version effective on a calendar date (FR-002)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryAcademicPeriodVersionView,
    description: 'Governing version returned',
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 404, description: 'No version takes effect that day' })
  effectiveOn(
    @Param('periodKey') periodKey: string,
    @Query() query: AcademicPeriodQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.effectiveOn(
      universityAuthorizationContext(req),
      periodKey,
      query,
    );
  }
}
