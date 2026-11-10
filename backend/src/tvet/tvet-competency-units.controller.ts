import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiParam, ApiResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { TVET_COMPETENCY_ROUTE_ROLES, parseTvetUnitKey, tvetCompetencyRequest } from './competency/tvet-competency-controller.helper';
import { TvetCompetencyUnitsService } from './competency/tvet-competency-units.service';
import {
  TvetCompetencyCreateProgrammeReferenceDto,
  TvetCompetencyCreateUnitVersionDto,
  TvetCompetencySchoolQueryDto,
} from './dto/tvet-competency-versions.dto';

/** Feature 91: immutable competency-unit versions and programme references. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted (COMPETENCY.CAPABILITY_NOT_GRANTED)' })
@ApiNotFoundResponse({ description: 'Not found in this tenant and school' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetCompetencyUnitsController {
  constructor(private readonly service: TvetCompetencyUnitsService) {}

  @Post('competency-units/:unitKey/versions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Create or supersede an immutable competency-unit version' })
  @ApiParam({ name: 'unitKey', type: String })
  @ApiResponse({ status: 201, description: 'The immutable version (replay returns the same version)' })
  @ApiResponse({ status: 400, description: 'COMPETENCY.UNIT_PROVENANCE_MISSING' })
  @ApiConflictResponse({ description: 'COMPETENCY.UNIT_VERSION_STALE_BASE or idempotency conflict' })
  @ApiResponse({ status: 422, description: 'COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE / UNIT_INCOMPATIBLE' })
  createVersion(@Param('unitKey') unitKey: string, @Body() dto: TvetCompetencyCreateUnitVersionDto, @Req() req: AuthenticatedRequest) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.createVersion(tenantId, parseTvetUnitKey(unitKey), dto, actor);
  }

  @Get('competency-units/:unitKey/versions')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List the versions of one competency unit (paged, max 100)' })
  @ApiParam({ name: 'unitKey', type: String })
  @ApiResponse({ status: 200, description: 'Paged versions with derived state and rule reference' })
  listUnitVersions(@Param('unitKey') unitKey: string, @Query() query: TvetCompetencySchoolQueryDto, @Req() req: AuthenticatedRequest) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.listVersions(tenantId, parseTvetUnitKey(unitKey), query, actor);
  }

  @Get('competency-unit-versions')
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List competency-unit versions of a school (empty catalogue is valid)' })
  @ApiResponse({ status: 200, description: 'Paged versions (max 100)' })
  listVersions(@Query() query: TvetCompetencySchoolQueryDto, @Req() req: AuthenticatedRequest) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.listVersions(tenantId, null, query, actor);
  }

  @Post('programs/:programId/unit-references')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TVET_COMPETENCY_ROUTE_ROLES)
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Reference an exact unit version from a programme' })
  @ApiParam({ name: 'programId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'The programme reference' })
  @ApiResponse({ status: 422, description: 'COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE' })
  createReference(
    @Param('programId', ParseUUIDPipe) programId: string,
    @Body() dto: TvetCompetencyCreateProgrammeReferenceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const { tenantId, actor } = tvetCompetencyRequest(req);
    return this.service.createProgrammeReference(tenantId, programId, dto, actor);
  }
}
