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
import { RecordTranscriptDeliveryDto } from './dto/transcript-delivery.dto';
import { TranscriptDeliveryService } from './transcript-delivery.service';
import { TranscriptDeliveryRecordResponseDto } from './dto/transcript-record-response.dto';

/**
 * FR-017 / US-90.9: records a transcript DELIVERY against a request. The route
 * accepts no outcome field; delivery never becomes acceptance here.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/transcript-requests')
@UseGuards(SupabaseGuard, RolesGuard)
export class TranscriptDeliveryController {
  constructor(private readonly deliveries: TranscriptDeliveryService) {}

  @Post(':id/deliveries')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Record delivery of a transcript to a recipient for a purpose (delivery only; no acceptance claim)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: TranscriptDeliveryRecordResponseDto })
  recordDelivery(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordTranscriptDeliveryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<TranscriptDeliveryRecordResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.deliveries.recordDelivery(id, tenantId, req.user.sub, dto);
  }
}
