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
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { CreateHearingReceiptDto } from '../dto/conduct-hearing-receipt.dto';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { ConductHearingReceiptService } from './conduct-hearing-receipt.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';
import { ConductHearingReceiptView } from '../dto/conduct-response.dto';

/**
 * FR-006: records the notice, accommodation and participation receipts that a
 * hearing's finalization is gated on.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductHearingReceiptController {
  constructor(private readonly receipts: ConductHearingReceiptService) {}

  @Post('hearings/:id/receipts')
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @Roles(...DISCIPLINE_MANAGE_ROLES)
  @ApiOperation({
    summary: 'Record a hearing receipt (notice, accommodation, participation)',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: ConductHearingReceiptView,
    description: 'Receipt recorded or replayed',
  })
  @ApiResponse({ status: 404, description: 'Hearing not found' })
  @ApiResponse({
    status: 409,
    description: 'Hearing finalized or intent reused',
  })
  @ApiResponse({
    status: 422,
    description: 'A conduct gate refused the receipt',
  })
  recordReceipt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateHearingReceiptDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return this.receipts.recordReceipt(tenantId, actorId, id, dto);
  }
}
