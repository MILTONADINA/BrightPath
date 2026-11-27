import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { VerifyTranscriptDto } from './dto/transcript-verify.dto';
import { TranscriptVerifyService } from './transcript-verify.service';
import { TranscriptVerifyResponseDto } from './dto/transcript-record-response.dto';

/**
 * FR-012 (BP-BLUEPRINT-0585-001): verify a transcript's exact bytes against the issuer's
 * registered key. Staff-only for now; a public verify route is an open question.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcripts')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptVerifyController {
  constructor(private readonly verifier: TranscriptVerifyService) {}

  @Post('verify')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.EXAM_OFFICER)
  @ApiOperation({
    summary:
      'Verify a transcript document against the issuer key version; a scanned seal, a substituted issuer, algorithm or key version, or altered bytes are refused with a generic 422',
  })
  @ApiCreatedResponse({ type: TranscriptVerifyResponseDto })
  verify(
    @Body() dto: VerifyTranscriptDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptVerifyResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.verifier.verify(tenantId, dto);
  }
}
