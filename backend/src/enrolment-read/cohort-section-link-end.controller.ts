import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApproverPathSchoolGuard } from '../approver-grants/approver-path-school.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DurableMutation } from '../common/durable-process/durable-mutation.decorator';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { caller, type LinkRequest } from './cohort-section-link-caller.helper';
import { CohortSectionLinkEndService } from './cohort-section-link-end.service';
import { SchoolDutyFactorGuard } from '../common/guards/school-duty-factor.guard';
import { SectionLinkApproverGuard } from './section-link-approver.guard';
import {
  CohortSectionLinkViewDto,
  EndCohortSectionLinkDto,
} from './dto/cohort-section-link.dto';

/** Feature 96 FR-013.c: end a published cohort-to-section link. */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment/schools/:organizationId/cohort-section-links')
export class CohortSectionLinkEndController {
  constructor(private readonly service: CohortSectionLinkEndService) {}

  @Post(':linkId/end')
  @UseGuards(
    SupabaseGuard,
    ApproverPathSchoolGuard,
    SectionLinkApproverGuard,
    SchoolDutyFactorGuard,
  )
  @DurableMutation('enrolment.cohort_section_link.end')
  @ApiOperation({ summary: 'End a published link: the school-named approver' })
  @ApiCreatedResponse({ type: CohortSectionLinkViewDto })
  @ApiNotFoundResponse({ description: 'Section link not found' })
  @ApiConflictResponse({
    description: 'ENROLMENT_SECTION_LINK_NOT_PUBLISHED',
  })
  @ProjectResponseOnto(CohortSectionLinkViewDto)
  end(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('linkId', ParseUUIDPipe) linkId: string,
    @Body() dto: EndCohortSectionLinkDto,
    @Req() req: LinkRequest,
  ) {
    return this.service.end(caller(req), {
      organizationId,
      linkId,
      reason: dto.reason,
      intentId: dto.intent_id,
    });
  }
}
