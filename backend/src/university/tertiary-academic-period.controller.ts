import { replayDuty } from '../tertiary/tertiary-replay.helper';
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
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { AcademicPeriodKeyPipe } from './dto/academic-period-key.pipe';
import { periodContext } from './period-publication.helper';
import { TertiaryPageQueryDto } from '../tertiary/dto/tertiary-base.dto';
import {
  PeriodDraftPage,
  PeriodHistoryPage,
  PeriodDraftView,
} from './period-draft.helper';
import {
  AcademicPeriodQueryDto,
  CreateAcademicPeriodVersionDto,
} from './dto/tertiary-academic-period.dto';
import { UniversityAcademicPeriodService } from './university-academic-period.service';
import { UniversityAcademicPeriodReadService } from './university-academic-period-read.service';
import {
  UniversityTertiaryAcademicPeriodVersionView,
  UniversityTertiaryAcademicPeriodWriteView,
} from './dto/university-tertiary-response.dto';

const DRAFT = 'tertiary.academic_period.draft';
const PUBLISH = 'tertiary.academic_period.publish';

@ApiTags('Tertiary Academic Periods')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/academic-periods')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryAcademicPeriodController {
  constructor(
    private readonly service: UniversityAcademicPeriodService,
    private readonly reads: UniversityAcademicPeriodReadService,
  ) {}

  @Post('drafts')
  @StoredSchoolCapability(DRAFT)
  @replayDuty(DRAFT)
  @ApiOperation({ summary: 'Save a calendar for independent publication' })
  @ApiResponse({ status: 201, type: PeriodDraftView })
  draft(
    @Body() dto: CreateAcademicPeriodVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.draft(periodContext(req), dto);
  }

  @Get('drafts')
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @ApiOperation({ summary: 'Read pending calendars for this school' })
  @ApiResponse({ status: 200, type: PeriodDraftPage })
  drafts(@Query() query: TertiaryPageQueryDto, @Req() req: RoleScopedRequest) {
    return this.reads.drafts(periodContext(req), query);
  }

  @Post('versions')
  @StoredSchoolCapability(PUBLISH)
  @replayDuty(PUBLISH)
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
    return this.service.createVersion(periodContext(req), dto);
  }

  @Get(':periodKey/versions')
  @StoredSchoolCapability(DRAFT, PUBLISH)
  @ApiOperation({
    summary:
      'List the latest 100 versions of one academic period, oldest first (FR-002)',
  })
  @ApiResponse({
    status: 200,
    type: PeriodHistoryPage,
    description: 'Versions returned',
  })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listVersions(
    @Param('periodKey', AcademicPeriodKeyPipe) periodKey: string,
    @Query() query: AcademicPeriodQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const ctx = periodContext(req);
    const items = await this.reads.listVersions(ctx, periodKey, query);
    return { pagination: 'STATIC_BOUNDED', items };
  }

  @Get(':periodKey/effective')
  @StoredSchoolCapability(DRAFT, PUBLISH)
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
    @Param('periodKey', AcademicPeriodKeyPipe) periodKey: string,
    @Query() query: AcademicPeriodQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.reads.effectiveOn(periodContext(req), periodKey, query);
  }
}
