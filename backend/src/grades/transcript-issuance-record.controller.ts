import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { TranscriptIssuanceRecordService } from './transcript-issuance-record.service';
import { TranscriptIssuanceRecordResponseDto } from './dto/transcript-record-response.dto';

/**
 * FR-015: read the official issuance record and its re-verification. School scope and
 * tenant are applied in the service; this route only authenticates and names the caller.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-issuances')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptIssuanceRecordController {
  constructor(private readonly records: TranscriptIssuanceRecordService) {}

  @Get(':id/record')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.EXAM_OFFICER)
  @ApiOperation({
    summary:
      'Read an official transcript issuance record: issuer, issued_at, exact-bytes digest, algorithm, key version and supersession, with the digest recomputed and the signature re-verified against the bound key version. 404 outside the caller school scope; 409 when the stored bytes do not match the digest.',
  })
  @ApiOkResponse({ type: TranscriptIssuanceRecordResponseDto })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptIssuanceRecordResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.records.record(
      tenantId,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
      id,
    );
  }
}
