import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  RecordDisclosureGrantDto,
  SelectTranscriptRequestDto,
} from './dto/transcript-disclosure.dto';
import { TranscriptDisclosureService } from './transcript-disclosure.service';
import {
  TranscriptDisclosureGrantResponseDto,
  TranscriptRequestSelectionResponseDto,
} from './dto/transcript-record-response.dto';

/**
 * FR-016 / FR-022: disclosure grants per exact purpose and recipient, and the
 * requester's selection of purpose, recipient and transcript type for a request.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptDisclosureController {
  constructor(private readonly disclosures: TranscriptDisclosureService) {}

  @Post('transcript-disclosure-grants')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Record a disclosure grant or withdrawal for one exact transcript purpose and recipient',
  })
  @ApiCreatedResponse({ type: TranscriptDisclosureGrantResponseDto })
  recordGrant(
    @Body() dto: RecordDisclosureGrantDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptDisclosureGrantResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.disclosures.recordGrant(tenantId, req.user.sub, dto);
  }

  @Post('transcript-requests/:id/selection')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Select purpose, recipient and transcript type for a request; the pair must hold a current grant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TranscriptRequestSelectionResponseDto })
  selectForRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SelectTranscriptRequestDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptRequestSelectionResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.disclosures.selectForRequest(id, tenantId, req.user.sub, dto);
  }
}
