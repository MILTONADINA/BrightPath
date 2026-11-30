import { ApiTertiaryRefusals } from './tertiary-refusals-api.decorator';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  TertiaryBoundaryCompletenessViewDto,
  TertiaryCaptureMethodActivationViewDto,
  TertiaryEvidenceRecordedDto,
  TertiaryRecordBoundaryCaseDto,
  TertiaryRecordCaptureMethodEvidenceDto,
} from './dto/tertiary-activation-evidence.dto';
import { TertiaryLabelPipe } from './tertiary-label.pipe';
import {
  resolveTertiaryActor,
  TERTIARY_ATTENDANCE_ROUTE_ROLES,
} from './tertiary-attendance-decisions.helper';
import { TertiaryActivationEvidenceService } from './tertiary-activation-evidence.service';

/**
 * Release-process evidence for feature 86: capture-method activation evidence
 * (FR-010) and boundary-case records (FR-011). Admin-only by capability grant.
 */
@ApiTags('Tertiary attendance decisions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED or no school scope',
})
@Controller('tertiary/attendance')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...TERTIARY_ATTENDANCE_ROUTE_ROLES)
export class TertiaryAttendanceActivationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evidence: TertiaryActivationEvidenceService,
  ) {}

  @Post('capture-methods/:method/evidence')
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record one dated capture-method evidence item (append-only)',
  })
  @ApiParam({
    name: 'method',
    description: 'Capture method label, e.g. biometric.fingerprint',
  })
  @ApiCreatedResponse({ type: TertiaryEvidenceRecordedDto })
  @ApiConflictResponse({
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiTertiaryRefusals(400)
  async recordMethodEvidence(
    @Req() req: RoleScopedRequest,
    @Param('method', TertiaryLabelPipe) method: string,
    @Body() dto: TertiaryRecordCaptureMethodEvidenceDto,
  ) {
    return this.evidence.recordMethodEvidence(
      await resolveTertiaryActor(this.prisma, req),
      method,
      dto,
    );
  }

  @Get('capture-methods/:method/activation')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary:
      'Activation blockers of a capture method: exact missing and stale evidence',
  })
  @ApiParam({ name: 'method' })
  @ApiOkResponse({ type: TertiaryCaptureMethodActivationViewDto })
  @ApiTertiaryRefusals(400)
  async methodActivation(
    @Req() req: RoleScopedRequest,
    @Param('method', TertiaryLabelPipe) method: string,
  ) {
    return this.evidence.methodActivation(
      await resolveTertiaryActor(this.prisma, req),
      method,
    );
  }

  @Post('boundary-cases')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record one boundary-case result for an operation (append-only)',
  })
  @ApiCreatedResponse({ type: TertiaryEvidenceRecordedDto })
  @ApiConflictResponse({
    description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  async recordBoundaryCase(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryRecordBoundaryCaseDto,
  ) {
    return this.evidence.recordBoundaryCase(
      await resolveTertiaryActor(this.prisma, req),
      dto,
    );
  }

  @Get('boundary-cases/:operation/completeness')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Whether every named boundary case has a passing record',
  })
  @ApiParam({ name: 'operation' })
  @ApiOkResponse({ type: TertiaryBoundaryCompletenessViewDto })
  @ApiTertiaryRefusals(400)
  async boundaryCompleteness(
    @Req() req: RoleScopedRequest,
    @Param('operation', TertiaryLabelPipe) operation: string,
  ) {
    return this.evidence.boundaryCompleteness(
      await resolveTertiaryActor(this.prisma, req),
      operation,
    );
  }
}
