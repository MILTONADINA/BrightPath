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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ENROLMENT_CREATE_CAPABILITY } from '../enrolment-create/enrolment-grant-scope.helper';
import { CohortSectionLinkService } from './cohort-section-link.service';
import { CohortSectionOptionsService } from './cohort-section-options.service';
import {
  CohortSectionLinkListQueryDto,
  CohortSectionLinkPageDto,
  CohortSectionLinkViewDto,
  CohortSectionOptionPageDto,
  CohortSectionOptionsQueryDto,
  DraftCohortSectionLinkDto,
  PublishCohortSectionLinkDto,
} from './dto/cohort-section-link.dto';

type LinkRequest = Parameters<typeof requestGrantPrincipalId>[0] & {
  user?: { tenant_id?: string | null };
};

/** The caller: an impersonated session is refused. */
function caller(req: LinkRequest) {
  const actorId = requestGrantPrincipalId(req);
  return { tenantId: requireTenantId(req.user?.tenant_id), actorId };
}

/** Feature 96 FR-013: draft, publish and list a school's cohort-to-section links. */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment/schools/:organizationId/cohort-section-links')
export class CohortSectionLinkController {
  constructor(
    private readonly service: CohortSectionLinkService,
    private readonly options: CohortSectionOptionsService,
  ) {}

  @Get('section-options')
  @UseGuards(SupabaseGuard, SchoolCapabilityGuard)
  @SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
  @ApiOperation({
    summary: 'Sections of the school a cohort version may be linked to',
  })
  @ApiOkResponse({ type: CohortSectionOptionPageDto })
  @ApiNotFoundResponse({ description: 'Cohort version not found' })
  sectionOptions(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: CohortSectionOptionsQueryDto,
    @Req() req: LinkRequest,
  ) {
    const { tenantId } = caller(req);
    return this.options.page(tenantId, organizationId, query);
  }

  @Post()
  @UseGuards(SupabaseGuard, SchoolCapabilityGuard)
  @SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
  @DurableMutation('enrolment.cohort_section_link.draft')
  @ApiOperation({
    summary:
      'Draft a cohort-to-section link; a repeat returns the same open draft',
  })
  @ApiCreatedResponse({ type: CohortSectionLinkViewDto })
  @ApiNotFoundResponse({ description: 'Cohort version not found' })
  @ApiConflictResponse({
    description: 'ENROLMENT_SECTION_LINK_TARGET_INVALID',
  })
  draft(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: DraftCohortSectionLinkDto,
    @Req() req: LinkRequest,
  ) {
    const { tenantId, actorId } = caller(req);
    return this.service.draft(tenantId, actorId, {
      organizationId,
      cohortVersionId: dto.cohort_version_id,
      classSectionId: dto.class_section_id,
    });
  }

  @Post(':linkId/publication')
  @UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
  @DurableMutation('enrolment.cohort_section_link.publish')
  @ApiOperation({
    summary:
      'Publish a drafted link: the school-named approver, never its drafter',
  })
  @ApiCreatedResponse({ type: CohortSectionLinkViewDto })
  @ApiNotFoundResponse({ description: 'Section link not found' })
  @ApiConflictResponse({
    description:
      'ENROLMENT_SECTION_LINK_SECOND_PERSON_REQUIRED, ENROLMENT_SECTION_LINK_NOT_DRAFT or ENROLMENT_SECTION_LINK_TARGET_INVALID',
  })
  publish(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('linkId', ParseUUIDPipe) linkId: string,
    @Body() _dto: PublishCohortSectionLinkDto,
    @Req() req: LinkRequest,
  ) {
    const { tenantId, actorId } = caller(req);
    return this.service.publish(tenantId, actorId, { organizationId, linkId });
  }

  @Get()
  @UseGuards(SupabaseGuard, ApproverPathSchoolGuard)
  @ApiOperation({
    summary:
      'List the links of one school, for a drafter or the named approver',
  })
  @ApiOkResponse({ type: CohortSectionLinkPageDto })
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: CohortSectionLinkListQueryDto,
    @Req() req: LinkRequest,
  ) {
    const { tenantId, actorId } = caller(req);
    return this.service.list(tenantId, actorId, organizationId, query);
  }
}
