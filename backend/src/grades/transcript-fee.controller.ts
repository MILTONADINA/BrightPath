import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  RecordTranscriptFeeDto,
  RetrievalAccessQueryDto,
} from './dto/transcript-fee.dto';
import { TranscriptFeeService } from './transcript-fee.service';
import { TranscriptFeeAccessService } from './transcript-fee-access.service';
import {
  TranscriptFeeObligationResponseDto,
  TranscriptFeeTotalResponseDto,
  TranscriptRetrievalAccessResponseDto,
} from './dto/transcript-fee-response.dto';

/**
 * FR-020 / US-90.10: records and reads a transcript fee as an exact-money obligation.
 * The fee is never a Boolean on the request, and no payment provider is called here.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptFeeController {
  constructor(
    private readonly fees: TranscriptFeeService,
    private readonly feeAccess: TranscriptFeeAccessService,
  ) {}

  @Post(':id/fee-obligations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Record a transcript fee obligation (exact money; supersedes only with a higher schedule_version)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TranscriptFeeObligationResponseDto })
  recordObligation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordTranscriptFeeDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptFeeObligationResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.fees.recordObligation(id, tenantId, req.user.sub, dto);
  }

  @Get(':id/fee-obligations/current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary: 'Read the fee obligation in force for a transcript request',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TranscriptFeeObligationResponseDto })
  currentObligation(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptFeeObligationResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.fees.getCurrentObligation(id, tenantId, req.user.sub);
  }

  @Get(':id/retrieval-access')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Decide retrieval access for a transcript request; a fee never denies a protected right',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: TranscriptRetrievalAccessResponseDto })
  retrievalAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RetrievalAccessQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptRetrievalAccessResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.feeAccess.decideRetrievalAccess(
      id,
      tenantId,
      req.user.sub,
      query.protected_right === 'true',
    );
  }

  @Get('students/:studentId/fee-total')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Total the current fee obligations of a student in one currency (refuses mixed currencies)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOkResponse({ type: TranscriptFeeTotalResponseDto })
  feeTotal(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptFeeTotalResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.feeAccess.totalCurrentObligations(
      studentId,
      tenantId,
      req.user.sub,
    );
  }
}
