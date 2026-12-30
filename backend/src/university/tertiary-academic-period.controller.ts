import {
  Body,
  Controller,
  ForbiddenException,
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
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPeriodDraftView } from './dto/tertiary-academic-period-draft.dto';
import {
  assertPublishableDraft,
  draftAcademicPeriod,
  listAcademicPeriodDrafts,
} from './university-academic-period-draft.helper';
import {
  AcademicPeriodQueryDto,
  CreateAcademicPeriodVersionDto,
} from './dto/tertiary-academic-period.dto';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  UniversityTertiaryAcademicPeriodVersionView,
  UniversityTertiaryAcademicPeriodWriteView,
} from './dto/university-tertiary-response.dto';

/** The scope is the schools of the caller's stored grant, never a role label. */
function periodContext(
  req: SchoolCapabilityRequest,
): UniversityAuthorizationContext {
  const tenantId = req.tenantId;
  const userId = req.user?.sub;
  if (!tenantId || !userId || !req.organizationScope) {
    throw new ForbiddenException('Academic period context is missing');
  }
  return {
    tenantId,
    userId,
    roleRows: [],
    organizationScope: req.organizationScope,
  };
}

/**
 * TertiaryAcademicPeriodController — FR-002 / BP-BLUEPRINT-0504-001.
 * Academic periods are effective-dated versions chosen by the institution, not
 * inferred from labels. Publishing a calendar date never publishes results.
 */
@ApiTags('Tertiary Academic Periods')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/academic-periods')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-CALENDAR-001')
export class TertiaryAcademicPeriodController {
  constructor(
    private readonly service: UniversityAcademicPeriodService,
    private readonly reads: UniversityAcademicPeriodReadService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('drafts')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Draft an academic period version (FR-002)' })
  @ApiResponse({ status: 201, type: AcademicPeriodDraftView })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 409, description: 'Reused intent' })
  draft(
    @Body() dto: CreateAcademicPeriodVersionDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return draftAcademicPeriod(this.prisma, periodContext(req), dto);
  }

  @Get('drafts')
  @ApiOperation({
    summary: 'List up to 100 academic period drafts of one school (FR-002)',
  })
  @ApiResponse({ status: 200, type: [AcademicPeriodDraftView] })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  listDrafts(
    @Query() query: AcademicPeriodQueryDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return listAcademicPeriodDrafts(
      this.prisma,
      periodContext(req),
      query.organization_id,
    );
  }

  @Post('versions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish a drafted academic period version; not by its author (FR-002)',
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
  async createVersion(
    @Body() dto: CreateAcademicPeriodVersionDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    const context = periodContext(req);
    await assertPublishableDraft(this.prisma, context, dto);
    return this.service.createVersion(context, dto);
  }

  @Get(':periodKey/versions')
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
    @Req() req: SchoolCapabilityRequest,
  ) {
    return this.reads.listVersions(periodContext(req), periodKey, query);
  }

  @Get(':periodKey/effective')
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
    @Req() req: SchoolCapabilityRequest,
  ) {
    return this.reads.effectiveOn(periodContext(req), periodKey, query);
  }
}
