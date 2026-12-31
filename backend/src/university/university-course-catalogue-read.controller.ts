import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { CourseCataloguePageQueryDto } from './dto/university-course-catalogue.dto';
import {
  CourseCatalogueCoursePage,
  CourseCatalogueDepartmentPage,
  CourseCatalogueDraftPage,
} from './dto/university-course-catalogue-response.dto';
import { courseActorOf } from './university-course-actor';
import { UniversityCourseCatalogueReadService } from './university-course-catalogue-read.service';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';

const DRAFT = 'university.course.draft';
const PUBLISH = 'university.course.publish';

/** Feature 88 FR-025: reads, admitted by either named course grant. */
@ApiTags('University course catalogue')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university/course-catalogue')
@UseGuards(SupabaseGuard, UniversityCourseCatalogueGuard)
export class UniversityCourseCatalogueReadController {
  constructor(private readonly reads: UniversityCourseCatalogueReadService) {}

  @Get('courses')
  @CourseDuties(DRAFT, PUBLISH)
  @ApiOperation({ summary: 'Published and retired courses, with figures' })
  @ProjectedResponse(CourseCatalogueCoursePage)
  courses(
    @Req() req: RoleScopedRequest,
    @Query() query: CourseCataloguePageQueryDto,
  ) {
    return this.reads.courses(courseActorOf(req), query);
  }

  @Get('drafts')
  @CourseDuties(DRAFT, PUBLISH)
  @ApiOperation({ summary: 'Open course drafts' })
  @ProjectedResponse(CourseCatalogueDraftPage)
  drafts(
    @Req() req: RoleScopedRequest,
    @Query() query: CourseCataloguePageQueryDto,
  ) {
    return this.reads.drafts(courseActorOf(req), query);
  }

  @Get('departments')
  @CourseDuties(DRAFT, PUBLISH)
  @ApiOperation({ summary: 'Departments of the schools the caller acts for' })
  @ProjectedResponse(CourseCatalogueDepartmentPage)
  departments(
    @Req() req: RoleScopedRequest,
    @Query() query: CourseCataloguePageQueryDto,
  ) {
    return this.reads.departments(courseActorOf(req), query);
  }
}
