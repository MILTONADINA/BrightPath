import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForDomainPersistenceCapability as rolesFor } from '../common/capabilities/domain-persistence.capabilities';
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
 * withdraw capability's role rows until a dedicated correction capability is
 * decided (OWNER-GRANT-001); the deny is unconditional either way.
 */
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard)
export class EnrolmentExitCorrectionController {
  @Post(':id/exit/corrections')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesFor('enrolment.exit.correct'))
  @Throttle(WITHDRAW_THROTTLE)
  @ApiOperation({
    summary:
      'Append a linked correction to a recorded withdrawal (disabled: not enabled by any release profile)',
    operationId: 'EnrolmentExitCorrectionController_append',
  })
  @ApiCreatedResponse({ type: EnrolmentExitCorrectionView })
  @ApiBadRequestResponse({ description: 'Invalid correction body' })
  @ApiNotFoundResponse({
    description: 'Operation is not enabled (RELEASE.OPERATION.DISABLED) or enrollment not found in scope',
  })
  append(
    @Param('id', ParseUUIDPipe) id: string,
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
