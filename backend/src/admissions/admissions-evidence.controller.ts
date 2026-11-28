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
import { AdmissionsEvidenceRequestService } from './admissions-evidence-request.service';
import { RequestEvidenceDto } from './dto/request-evidence.dto';
import { AdmissionsEvidenceRequestView } from './dto/admissions-command-response.dto';

/**
 * BP-APPLICATION-EVIDENCE-REQUEST-001 route. AdmissionsReleaseGuard runs first and
 * denies with RELEASE.OPERATION.DISABLED while FIRST_SCHOOL_PORTAL_V1 does not
 * admit the row (FR-017), so this handler has no reachable success path in that
 * profile. The authenticated guards and the service are wired for the release
 * that admits the row.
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
export class AdmissionsEvidenceController {
  constructor(private readonly evidence: AdmissionsEvidenceRequestService) {}

  @Post('admissions/applications/:id/evidence-requests')
  @HttpCode(201)
  @Roles(UserRole.ADMIN, UserRole.REGISTRAR)
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @AdmissionsOperation('BP-APPLICATION-EVIDENCE-REQUEST-001')
  @ApiOperation({
    summary: 'Request approved evidence for an application (versioned)',
  })
  @ApiParam({ name: 'id', description: 'Application id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AdmissionsEvidenceRequestView,
    description: 'Evidence request recorded',
  })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED (profile) or RESOURCE.NOT_FOUND (unknown or out-of-scope application)',
  })
  @ApiResponse({
    status: 409,
    description:
      'ADMISSIONS.POLICY.NOT_CONFIGURED, ADMISSIONS.APPLICATION.STATE_CONFLICT or IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  })
  @ApiResponse({
    status: 422,
    description: 'ADMISSIONS.EVIDENCE.OUTSIDE_APPROVED_CRITERIA',
  })
  requestEvidence(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RequestEvidenceDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.evidence.requestEvidence(tenant_id, id, dto, actorId);
  }
}
