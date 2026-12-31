import { CanonicalParseUUIDPipe } from '../common/validation/canonical-uuid';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import { rolesForDomainPersistenceCapability as rolesFor } from '../common/capabilities/domain-persistence.capabilities';
import { domainPersistenceActor } from '../domain-persistence/domain-persistence-identity.helper';
import { WITHDRAW_THROTTLE } from '../domain-persistence/domain-persistence-throttle';
import { EnrolmentExitView } from './dto/enrolment-exit-response.dto';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import { EnrolmentExitService } from './enrolment-exit.service';
import { EnrolmentExitReadGuard } from './enrolment-exit-read.guard';

/**
 * BP-PROGRESSION-WITHDRAW-001 (feature 14). The EXISTING withdraw route moved
 * here unchanged in path and operation id (no second withdrawal route exists),
 * now carrying the extended DTO, the `enrolment.withdraw` capability, the leaf
 * school + enrolment predicates and the intent_id contract; plus the read of
 * the recorded exit.
 */
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard)
export class EnrolmentExitController {
  constructor(private readonly exits: EnrolmentExitService) {}

  @Post(':id/withdraw')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SchoolCapabilityGuard, EnrollmentWriteScopeGuard)
  @SchoolCapability('BP-PROGRESSION-WITHDRAW-001')
  @Throttle(WITHDRAW_THROTTLE)
  @ApiOperation({
    summary:
      'Withdraw an enrollment (ends one active enrolment; history retained)',
    // Pinned: generated clients address this operation by its released id.
    operationId: 'EnrollmentsMutationsController_withdraw',
  })
  @ApiOkResponse({ type: EnrolmentExitView })
  @ApiNotFoundResponse({ description: 'Enrollment not found in scope' })
  @ApiConflictResponse({
    description: 'Enrollment is not active or intent reused',
  })
  @ProjectResponseOnto(EnrolmentExitView)
  async withdraw(
    @Req() req: RoleScopedRequest,
    @Param('id', CanonicalParseUUIDPipe) id: string,
    @Body() dto: WithdrawEnrollmentDto,
  ) {
    return this.exits.withdraw(domainPersistenceActor(req), id, dto);
  }

  @Get(':id/exit')
  @UseGuards(EnrolmentExitReadGuard)
  @SchoolCapability('BP-PROGRESSION-WITHDRAW-001')
  @Roles(...rolesFor('enrolment.read'))
  @ApiOperation({
    summary: 'Read the withdrawal exit recorded for an enrollment',
  })
  @ApiOkResponse({ type: EnrolmentExitView })
  @ApiNotFoundResponse({ description: 'Enrollment or exit not found in scope' })
  @ProjectResponseOnto(EnrolmentExitView)
  async read(
    @Req() req: RoleScopedRequest,
    @Param('id', CanonicalParseUUIDPipe) id: string,
  ) {
    return this.exits.read(domainPersistenceActor(req), id);
  }
}
