import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ENROLMENT_CREATE_CAPABILITY } from '../enrolment-create/enrolment-grant-scope.helper';
import { guardedSchools } from '../enrolment-create/enrolment-guarded-schools.helper';
import { caller, type LinkRequest } from './cohort-section-link-caller.helper';
import {
  EnrolmentLearnerPageDto,
  EnrolmentLearnerQueryDto,
} from './dto/enrolment-learner.dto';
import { EnrolmentLearnerService } from './enrolment-learner.service';

@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment/learners')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability(ENROLMENT_CREATE_CAPABILITY)
export class EnrolmentLearnerController {
  constructor(private readonly learners: EnrolmentLearnerService) {}

  @Get()
  @ApiOperation({ summary: 'Choose a learner in the current enrolment school' })
  @ApiOkResponse({ type: EnrolmentLearnerPageDto })
  @ProjectResponseOnto(EnrolmentLearnerPageDto)
  list(
    @Req() req: LinkRequest & SchoolCapabilityRequest,
    @Query() query: EnrolmentLearnerQueryDto,
  ) {
    const { tenantId, actorId } = caller(req);
    return this.learners.list(
      tenantId,
      actorId,
      guardedSchools(req.organizationScope),
      query,
    );
  }
}
