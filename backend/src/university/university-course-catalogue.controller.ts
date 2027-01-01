import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  CourseCatalogueRevisionDto,
  CreateCourseCatalogueDraftDto,
  EditCourseCatalogueDraftDto,
} from './dto/university-course-catalogue.dto';
import {
  CourseCatalogueDiscardedView,
  CourseCatalogueDraftView,
  CourseCatalogueRetiredView,
} from './dto/university-course-catalogue-response.dto';
import { courseActorOf } from './university-course-actor';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';
import { UniversityCourseWriterService } from './university-course-writer.service';
import {
  courseDraftReplay,
  retiredCourseReplay,
} from './university-structure-replay.helper';

const DRAFT = 'university.course.draft';
const PUBLISH = 'university.course.publish';

/** Feature 88 FR-025: writes, one named course grant per route. */
@ApiTags('University course catalogue')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university/course-catalogue')
@UseGuards(SupabaseGuard, UniversityCourseCatalogueGuard)
export class UniversityCourseCatalogueController {
  constructor(private readonly writer: UniversityCourseWriterService) {}

  @Post('drafts')
  @ReplayedThrough(courseDraftReplay)
  @CourseDuties(DRAFT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Draft a course or its next version' })
  @ProjectedResponse(CourseCatalogueDraftView, { created: true })
  @ApiNotFoundResponse({ description: 'Department or course not found' })
  @ApiConflictResponse({ description: 'Code in use or a draft exists' })
  createDraft(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreateCourseCatalogueDraftDto,
  ) {
    return this.writer.createDraft(courseActorOf(req), dto);
  }

  @Put('drafts/:draftId')
  @ReplayedThrough(courseDraftReplay)
  @CourseDuties(DRAFT)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Edit an open course draft' })
  @ProjectedResponse(CourseCatalogueDraftView)
  @ApiConflictResponse({ description: 'Stale, not open or code in use' })
  editDraft(
    @Req() req: RoleScopedRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: EditCourseCatalogueDraftDto,
  ) {
    return this.writer.editDraft(courseActorOf(req), draftId, dto);
  }

  @Post('drafts/:draftId/discard')
  @CourseDuties(DRAFT)
  @HttpCode(200)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Discard your own draft of a new course' })
  @ProjectedResponse(CourseCatalogueDiscardedView)
  @ApiConflictResponse({ description: 'Not open or not a new course' })
  discard(
    @Req() req: RoleScopedRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
  ) {
    return this.writer.discard(courseActorOf(req), draftId);
  }

  @Post('drafts/:draftId/publish')
  @ReplayedThrough(courseDraftReplay)
  @CourseDuties(PUBLISH)
  @HttpCode(200)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Publish a draft written by another person' })
  @ProjectedResponse(CourseCatalogueDraftView)
  @ApiNotFoundResponse({ description: 'Draft not found' })
  @ApiConflictResponse({ description: 'Stale, retired or code in use' })
  publish(
    @Req() req: RoleScopedRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: CourseCatalogueRevisionDto,
  ) {
    return this.writer.publish(
      courseActorOf(req),
      draftId,
      dto.expected_revision,
    );
  }

  @Post('courses/:courseId/retire')
  @ReplayedThrough(retiredCourseReplay)
  @CourseDuties(PUBLISH)
  @HttpCode(200)
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Retire a published course; history is kept' })
  @ProjectedResponse(CourseCatalogueRetiredView)
  @ApiNotFoundResponse({ description: 'Course not found' })
  retire(
    @Req() req: RoleScopedRequest,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.writer.retire(courseActorOf(req), courseId);
  }
}
