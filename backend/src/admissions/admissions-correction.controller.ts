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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { mutationIdentity } from '../enrollments/enrollment-mutation-identity';
import {
  AdmissionsOperation,
  AdmissionsReleaseGuard,
} from './admissions-release.guard';
import { AdmissionsIdempotencyKeyGuard } from './admissions-idempotency-key.guard';
import { AdmissionsCorrectionService } from './admissions-correction.service';
import { CorrectApplicationDto } from './dto/correct-application.dto';
import { AdmissionsCorrectionView } from './dto/admissions-command-response.dto';

/**
 * BP-APPLICATION-CORRECT-001 route. AdmissionsReleaseGuard runs first and denies
 * with RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not admit the
 * row (FR-017). The per-route throttle is the provisional 30/min admissions
 * mutation budget (features/feature-04-admissions.md, API Requirements).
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
export class AdmissionsCorrectionController {
  constructor(private readonly corrections: AdmissionsCorrectionService) {}

  @Post('admissions/applications/:id/corrections')
  @HttpCode(201)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @AdmissionsOperation('BP-APPLICATION-CORRECT-001')
  @ApiOperation({
    summary: 'Record one versioned, append-only application correction',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsCorrectionView,
    description: 'Correction version recorded',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope application)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.CORRECTION.STALE_BASE, ADMISSIONS.CORRECTION.DEPENDENT_OFFER_ACTIVE, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  correctApplication(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectApplicationDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.corrections.correctApplication(tenant_id, id, dto, actorId);
  }
}
