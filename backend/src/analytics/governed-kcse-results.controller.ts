import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AdmitsStaffByGrant } from '../auth/role-grants/staff-grant-route';
import {
  bodiedSchool,
  queriedSchool,
  schoolRecordsRefused,
} from '../release-control/governed/school-record-route';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  GovernedRequest,
  IdempotencyKey,
  SCHOOL_ROUTE_ROLES,
  SchoolPageQueryDto,
  SchoolPublishDto,
  schoolActor,
} from '../release-control/governed/governed-http';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  GovernedPageDto,
  GovernedViewDto,
} from '../release-control/governed/governed.responses';
import { DraftKcseResultDto } from './dto/governed-kcse-results.dto';
import { KcseDraftOptionsDto } from './dto/governed-kcse-draft-options.dto';
import { KcseDraftOptionsService } from './governed-kcse-draft-options.service';
import { KcseResultsService } from './governed-kcse-results.service';

/** Feature 55 GR-09/GR-10: school routes; tenant and school are verified. */
@ApiTags('National Exam Results')
@ApiBearerAuth('supabase-jwt')
@Controller('kcse-results')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SCHOOL_ROUTE_ROLES)
export class KcseResultsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: KcseResultsService,
    private readonly choices: KcseDraftOptionsService,
  ) {}

  @Get('draft-options')
  @AdmitsStaffByGrant(queriedSchool, schoolRecordsRefused)
  @ProjectedResponse(KcseDraftOptionsDto)
  @ApiOperation({ summary: 'List the learners and subjects a result names' })
  async draftOptions(
    @Req() req: GovernedRequest,
    @Query() query: SchoolPageQueryDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      query.organizationId,
    );
    return this.choices.options(scope, actorId, query);
  }

  @Get()
  @AdmitsStaffByGrant(queriedSchool, schoolRecordsRefused)
  @ProjectedResponse(GovernedPageDto)
  @ApiOperation({ summary: 'List exam result versions of a school' })
  async list(@Req() req: GovernedRequest, @Query() query: SchoolPageQueryDto) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      query.organizationId,
    );
    return this.service.list(scope, actorId, query);
  }

  @Post('drafts')
  @AdmitsStaffByGrant(bodiedSchool, schoolRecordsRefused)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Draft an exam result version' })
  async draft(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Body() dto: DraftKcseResultDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      dto.organizationId,
    );
    return this.service.draft(scope, actorId, intentId, dto);
  }

  @Post('drafts/:draftId/publication')
  @AdmitsStaffByGrant(bodiedSchool, schoolRecordsRefused)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(GovernedViewDto, { created: true })
  @ApiOperation({ summary: 'Publish a drafted exam result version' })
  async publish(
    @Req() req: GovernedRequest,
    @IdempotencyKey() intentId: string,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: SchoolPublishDto,
  ) {
    const { scope, actorId } = await schoolActor(
      this.prisma,
      req,
      dto.organizationId,
    );
    return this.service.publish(scope, actorId, intentId, draftId);
  }
}
