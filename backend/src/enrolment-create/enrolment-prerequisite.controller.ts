import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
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
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ACADEMIC_ENROLLMENT_WRITE_ROLES } from '../academic/academic-enrollment-policy.roles';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import { CreateEnrolmentPrerequisiteDto } from './dto/create-enrolment-prerequisite.dto';

/**
 * POST /enrolment-prerequisites (BP-ENROLMENT-CREATE-001). Tenant and actor are
 * derived from the authenticated request, never from the body.
 */
@ApiTags('Enrolment')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrolment-prerequisites')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrolmentPrerequisiteController {
  constructor(private readonly service: EnrolmentPrerequisiteService) {}

  @Post()
  @Roles(...ACADEMIC_ENROLLMENT_WRITE_ROLES)
  @ApiOperation({
    summary:
      'Authorize one prerequisite record for a learner at a school, against its published policy (idempotent by intent_id)',
  })
  @ApiCreatedResponse({
    description:
      'The authorized record. A replay of the same intent_id returns the same record with no second authorization.',
  })
  @ApiConflictResponse({
    description:
      'Coded refusal: ENROLMENT_PREREQUISITE_NOT_CONFIGURED, ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED or ENROLMENT_INTENT_REUSED.',
  })
  @ApiNotFoundResponse({ description: 'Learner not found at this school' })
  authorize(
    @Body() dto: CreateEnrolmentPrerequisiteDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.authorize(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }
}
