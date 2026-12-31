import { CanonicalParseUUIDPipe } from '../common/validation/canonical-uuid';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';

import { WITHDRAW_THROTTLE } from '../domain-persistence/domain-persistence-throttle';
import {
  EnrolmentExitCorrectionDto,
  EnrolmentExitCorrectionView,
} from './dto/enrolment-exit-correction.dto';
import { assertEnrolmentExitCorrectionEnabled } from './enrolment-exit-correction.helper';

/**
 * BP-PROGRESSION-WITHDRAW-001 (feature 14 FR-010): corrections to a recorded
 * withdrawal append a linked fact. The route, table and authority are NOT in
 * the feature spec or BLUEPRINT.md (open question), so the operation is
 * registered disabled: it is denied at the server with
 * RELEASE.OPERATION.DISABLED before any domain read. Authorization reuses the
 * withdraw capability's live school grants until a dedicated correction capability is
 * decided (OWNER-GRANT-001); the deny is unconditional either way.
 */
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
export class EnrolmentExitCorrectionController {
  @Post(':id/exit/corrections')
  @HttpCode(HttpStatus.CREATED)
  @SchoolCapability('BP-PROGRESSION-WITHDRAW-001')
  @Throttle(WITHDRAW_THROTTLE)
  @ApiOperation({
    summary:
      'Append a linked correction to a recorded withdrawal (disabled: not enabled by any release profile)',
    operationId: 'EnrolmentExitCorrectionController_append',
  })
  @ApiCreatedResponse({ type: EnrolmentExitCorrectionView })
  @ApiBadRequestResponse({ description: 'Invalid correction body' })
  @ApiNotFoundResponse({
    description:
      'Operation is not enabled (RELEASE.OPERATION.DISABLED) or enrollment not found in scope',
  })
  append(
    @Param('id', CanonicalParseUUIDPipe) id: string,
    @Body() dto: EnrolmentExitCorrectionDto,
  ): EnrolmentExitCorrectionView {
    void id;
    void dto;
    assertEnrolmentExitCorrectionEnabled();
    // Unreachable while disabled; enabling requires the correction table and
    // route contract (open question) and a service that appends the fact.
    throw new Error('unreachable: enrolment exit correction is disabled');
  }
}
