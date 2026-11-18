import {
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsWithdrawalService } from './admissions-withdrawal.service';
import {
  AdmissionsWithdrawApplicationDto,
  AdmissionsWithdrawalViewDto,
} from './dto/withdraw-application.dto';

/**
 * BP-APPLICATION-WITHDRAW-001 route. AdmissionsReleaseGuard runs first and denies
 * with RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not admit the
 * row (FR-017). No staff role is accepted: @SkipRoles keeps authentication and the
 * service admits only current applicant or representative authority through
 * AdmissionsRespondentAuthorityPort, whose only binding denies every principal.
 */
@ApiTags('Admissions')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(
  AdmissionsReleaseGuard,
  SupabaseGuard,
  RolesGuard,
  AdmissionsIdempotencyKeyGuard,
)
export class AdmissionsWithdrawalController {
  constructor(private readonly withdrawals: AdmissionsWithdrawalService) {}

  @Post('admissions/applications/:id/withdrawal')
  @HttpCode(201)
  @SkipRoles()
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-WITHDRAW-001')
  @ApiOperation({
    summary:
      'Withdraw an application under current applicant or representative authority',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Stable key for replaying this withdrawal',
  })
  @ApiCreatedResponse({
    description:
      'The one withdrawal of the application (a repeat returns the same withdrawal)',
    type: AdmissionsWithdrawalViewDto,
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown, out-of-scope or no applicant authority)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.WITHDRAWAL.ACCEPTED_ENROLMENT, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 400,
    description: 'IDEMPOTENCY_KEY_REQUIRED or body validation failure',
  })
  withdraw(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdmissionsWithdrawApplicationDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.withdrawals.withdraw(tenant_id, id, dto, actorId);
  }
}
