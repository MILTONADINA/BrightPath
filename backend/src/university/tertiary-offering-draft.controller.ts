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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  CourseOfferingDraftPageView,
  CourseOfferingDraftView,
  DraftCourseOfferingDto,
  OfferingActDto,
  OfferingSchoolQueryDto,
  PublishCourseOfferingDraftDto,
} from './dto/tertiary-offering-draft.dto';
import { OfferingSectionMappingView } from './dto/tertiary-offering-section-mapping.dto';
import { courseActorOf } from './university-course-actor';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';
import { offeringActorOf } from './university-offering-act.helper';
import {
  actingSchool,
  openDrafts,
} from './university-offering-draft-read.helper';
import { UniversityOfferingDraftService } from './university-offering-draft.service';
import { UniversityOfferingMappingConfirmService } from './university-offering-mapping-confirm.service';
import {
  mappingReplay,
  offeringDraftReplay,
} from './university-offering-replay.helper';

const DRAFT = 'tertiary.course_offering.draft';
const PUBLISH = 'tertiary.course_offering.publish';

const schoolOf = (req: RoleScopedRequest, org: string) => {
  const actor = courseActorOf(req);
  return { ...actor, org: actingSchool(actor.schools, org) };
};

/**
 * Feature 89 FR-021.6 to FR-021.8: draft, publish and confirm. Only a stored
 * named grant at the school admits; no role is read.
 */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'No named grant, or support session' })
@ApiResponse({ status: 404, description: 'Not found in this school' })
@Controller('university')
@UseGuards(SupabaseGuard, UniversityCourseCatalogueGuard)
export class TertiaryOfferingDraftController {
  constructor(
    private readonly drafts: UniversityOfferingDraftService,
    private readonly mappings: UniversityOfferingMappingConfirmService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('course-offerings')
  @ReplayedThrough(offeringDraftReplay)
  @CourseDuties(DRAFT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Draft a course offering (FR-021)' })
  @ProjectedResponse(CourseOfferingDraftView, { created: true })
  @ApiResponse({ status: 409, description: 'Stale, offered or reused intent' })
  draft(@Body() dto: DraftCourseOfferingDto, @Req() req: RoleScopedRequest) {
    schoolOf(req, dto.organization_id);
    return this.drafts.draft(offeringActorOf(req), dto);
  }

  @Get('course-offering-drafts')
  @CourseDuties(DRAFT, PUBLISH)
  @ApiOperation({ summary: 'List the open offering drafts of one school' })
  @ProjectedResponse(CourseOfferingDraftPageView)
  list(@Query() query: OfferingSchoolQueryDto, @Req() req: RoleScopedRequest) {
    const { tenantId, userId, org } = schoolOf(req, query.organization_id);
    return openDrafts(this.prisma, tenantId, userId, org, query);
  }

  @Post('course-offering-drafts/:draftId/publish')
  @ReplayedThrough(offeringDraftReplay)
  @CourseDuties(PUBLISH)
  @HttpCode(200)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish an offering another person drafted' })
  @ProjectedResponse(CourseOfferingDraftView)
  @ApiResponse({ status: 409, description: 'Stale or not open' })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: PublishCourseOfferingDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    schoolOf(req, dto.organization_id);
    return this.drafts.publish(offeringActorOf(req), draftId, dto);
  }

  @Post('course-offering-drafts/mappings/:id/confirm')
  @ReplayedThrough(mappingReplay)
  @CourseDuties(PUBLISH)
  @HttpCode(200)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Confirm a mapping another person made' })
  @ProjectedResponse(OfferingSectionMappingView)
  @ApiResponse({ status: 409, description: 'Ended or already confirmed' })
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OfferingActDto,
    @Req() req: RoleScopedRequest,
  ) {
    schoolOf(req, dto.organization_id);
    return this.mappings.confirm(offeringActorOf(req), id, dto);
  }
}
