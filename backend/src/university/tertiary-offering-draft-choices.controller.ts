import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  OfferingSchoolQueryDto,
  UnlinkedOfferingPageView,
} from './dto/tertiary-offering-draft.dto';
import {
  MappingChoicePageView,
  OfferingSectionMappingPageView,
} from './dto/tertiary-offering-section-mapping.dto';
import { courseActorOf } from './university-course-actor';
import {
  CourseDuties,
  UniversityCourseCatalogueGuard,
} from './university-course-catalogue.guard';
import {
  actingSchool,
  courseChoices,
  unlinkedChoices,
  yearChoices,
} from './university-offering-draft-read.helper';
import { UniversityOfferingMappingConfirmService } from './university-offering-mapping-confirm.service';

const DRAFT = 'tertiary.course_offering.draft';
const PUBLISH = 'tertiary.course_offering.publish';

const schoolOf = (req: RoleScopedRequest, org: string) => {
  const actor = courseActorOf(req);
  return { ...actor, org: actingSchool(actor.schools, org) };
};

/** Feature 89 FR-021: the lists the offering and confirmation screen picks from. */
@ApiTags('Tertiary Offerings')
@ApiBearerAuth('supabase-jwt')
@ApiResponse({ status: 401, description: 'Unauthorized' })
@ApiResponse({ status: 403, description: 'No named grant, or support session' })
@ApiResponse({ status: 404, description: 'Not found in this school' })
@Controller('university/course-offering-drafts')
@UseGuards(SupabaseGuard, UniversityCourseCatalogueGuard)
export class TertiaryOfferingDraftChoicesController {
  constructor(
    private readonly mappings: UniversityOfferingMappingConfirmService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('courses')
  @CourseDuties(DRAFT)
  @ApiOperation({ summary: 'List the published courses that can be offered' })
  @ProjectedResponse(MappingChoicePageView)
  courses(
    @Query() query: OfferingSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { tenantId, org } = schoolOf(req, query.organization_id);
    return courseChoices(this.prisma, tenantId, org, query);
  }

  @Get('academic-years')
  @CourseDuties(DRAFT)
  @ApiOperation({ summary: 'List the academic years of an offering draft' })
  @ProjectedResponse(MappingChoicePageView)
  years(@Query() query: OfferingSchoolQueryDto, @Req() req: RoleScopedRequest) {
    const { tenantId } = schoolOf(req, query.organization_id);
    return yearChoices(this.prisma, tenantId, query);
  }

  @Get('unlinked-offerings')
  @CourseDuties(DRAFT)
  @ApiOperation({ summary: 'List stored offerings that name no course yet' })
  @ProjectedResponse(UnlinkedOfferingPageView)
  unlinked(
    @Query() query: OfferingSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { tenantId, org } = schoolOf(req, query.organization_id);
    return unlinkedChoices(this.prisma, tenantId, org, query);
  }

  @Get('pending-mappings')
  @CourseDuties(PUBLISH)
  @ApiOperation({ summary: 'List the mappings awaiting a second person' })
  @ProjectedResponse(OfferingSectionMappingPageView)
  pending(
    @Query() query: OfferingSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { tenantId, org } = schoolOf(req, query.organization_id);
    return this.mappings.pending(tenantId, org, query);
  }
}
