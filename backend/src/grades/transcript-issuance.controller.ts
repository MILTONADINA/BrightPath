import {
  Body,
  Controller,
  Param,
  Post,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOperation,
  ApiTags,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { IssueTranscriptDto } from './dto/transcript-issuance.dto';
import { TranscriptIssuanceResponseDto } from './dto/transcript-issuance-response.dto';
import { TranscriptIssuanceService } from './transcript-issuance.service';

/**
 * FR-018 (BP-BLUEPRINT-0588-001): issue an official transcript for a request. The issuer
 * role is separate from the preparer; the server builds and signs the bytes.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptIssuanceController {
  constructor(private readonly issuance: TranscriptIssuanceService) {}

  @Post(':id/issue')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Issue a transcript: freeze the GPA source, build the content-addressed artifact, sign it with the active issuer key and verify it before the row exists; 409 when the key is revoked or missing; 503 when no signer is configured',
  })
  @ApiConflictResponse({
    description:
      'TRANSCRIPT.ACTIVATION.NOT_EVIDENCED (FR-026) while any pre-activation evidence case is failed or not_evidenced; also key revoked/missing and lost issuance races',
  })
  @ApiResponse({
    status: 201,
    type: TranscriptIssuanceResponseDto,
    description:
      'Issued (a same-intent replay answers the same body); the signed bytes are downloaded by capability, never returned here',
  })
  issue(
    @Param('id', ParseUUIDPipe) requestId: string,
    @Body() dto: IssueTranscriptDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.issuance.issue(
      tenantId,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
      requestId,
      dto,
    );
  }
}
