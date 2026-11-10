import {
  Body,
  Controller,
  Get,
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
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { RecordTranscriptFeeDto } from './dto/transcript-fee.dto';
import { TranscriptFeeService } from './transcript-fee.service';

/**
 * FR-020 / US-90.10: records and reads a transcript fee as an exact-money obligation.
 * The fee is never a Boolean on the request, and no payment provider is called here.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptFeeController {
  constructor(private readonly fees: TranscriptFeeService) {}

  @Post(':id/fee-obligations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Record a transcript fee obligation (exact money; supersedes only with a higher schedule_version)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  recordObligation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordTranscriptFeeDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.fees.recordObligation(id, tenantId, req.user.sub, dto);
  }

  @Get(':id/fee-obligations/current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary: 'Read the fee obligation in force for a transcript request',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  currentObligation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.fees.getCurrentObligation(id, tenantId);
  }
}
