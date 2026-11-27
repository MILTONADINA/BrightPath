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
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsDecisionService } from './admissions-decision.service';
import {
  AdmissionsDecisionResponseDto,
  RecordDecisionDto,
} from './dto/record-decision.dto';

/**
 * BP-ADMISSION-DECIDE-001 route (replaces the FR-017 disabled stub at this path).
 * AdmissionsReleaseGuard runs first and denies with RELEASE.OPERATION.DISABLED
 * while FIRST_SCHOOL_PORTAL_V1 does not admit the row (FR-017).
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
export class AdmissionsDecisionController {
  constructor(private readonly decisions: AdmissionsDecisionService) {}

  @Post('admissions/applications/:id/decision')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-ADMISSION-DECIDE-001')
  @ApiOperation({
    summary: 'Record one reasoned admission decision (immutable)',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description:
      'Decision recorded; candidate_warning reports duplicate/shared-contact evaluation (never merged)',
    type: AdmissionsDecisionResponseDto,
  })
  @ApiResponse({
    status: 403,
    description:
      'ADMISSIONS.REVIEW.CONFLICT_DECLARED (declared or recorded decider conflict; nothing written)',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope application)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.DECISION.STALE_EVIDENCE, ADMISSIONS.DECISION.STALE_CAPACITY, ADMISSIONS.DECISION.STALE_POLICY, ADMISSIONS.DECISION.DUPLICATE, ADMISSIONS.DECISION.REVIEW_REQUIRED, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 422,
    description:
      'ADMISSIONS.DECISION.SCORE_ONLY_BASIS (a score is evidence only; a human reason is required)',
  })
  recordDecision(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordDecisionDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.decisions.recordDecision(tenant_id, id, dto, actorId);
  }
}
