import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { recordBoundaryRoles } from '../../common/capabilities/record-boundaries.capabilities';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { TRANSFER_OPS } from './transfer-access.helper';
import { TransfersService } from './transfers.service';
import { RecordBoundariesTransferCreateRequestDto } from './dto/transfer-request.dto';
import {
  RecordBoundariesTransferDestinationDecisionDto,
  RecordBoundariesTransferSourceDecisionDto,
} from './dto/transfer-decision.dto';
import {
  RecordBoundariesTransferDestinationViewResponseDto,
  RecordBoundariesTransferSourceViewResponseDto,
} from './dto/transfer-response.dto';

/**
 * Internal transfer (BP-TRANSFER-INTERNAL-001; FR-035, FR-036). Every route is
 * denied today: the grants are empty (OWNER-GRANT-001) and the release profile
 * keeps the writes off (TRANSFER.INTERNAL.NOT_APPROVED).
 */
@ApiTags('Record boundaries: transfers')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'TRANSFER.INTERNAL.NOT_APPROVED, TRANSFER.AUTHORITY.REQUIRED or TRANSFER.DECISION.NOT_INDEPENDENT',
})
@ApiNotFoundResponse({ description: 'Not found (non-disclosing)' })
@Controller('transfers')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransfersController {
  constructor(private readonly service: TransfersService) {}

  @Post()
  @Roles(...recordBoundaryRoles(TRANSFER_OPS.REQUEST))
  @ApiOperation({
    summary:
      'Open one internal transfer to a sibling leaf school (idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: RecordBoundariesTransferSourceViewResponseDto })
  @ApiConflictResponse({
    description:
      'TRANSFER.LEARNER.ALREADY_OPEN or an intent reused for a different request',
  })
  @ApiUnprocessableEntityResponse({
    description: 'TRANSFER.DESTINATION.INVALID',
  })
  request(
    @Body() dto: RecordBoundariesTransferCreateRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.request(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Post(':id/source-decision')
  @HttpCode(200)
  @Roles(...recordBoundaryRoles(TRANSFER_OPS.SOURCE_DECIDE))
  @ApiOperation({ summary: 'Record the source school decision' })
  @ApiOkResponse({ type: RecordBoundariesTransferSourceViewResponseDto })
  @ApiConflictResponse({ description: 'TRANSFER.STATE.CONFLICT' })
  sourceDecision(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RecordBoundariesTransferSourceDecisionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.sourceDecision(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
      dto,
    );
  }

  @Post(':id/destination-decision')
  @HttpCode(200)
  @Roles(...recordBoundaryRoles(TRANSFER_OPS.DESTINATION_DECIDE))
  @ApiOperation({
    summary:
      'Record the destination school decision (a different person from the source approver)',
  })
  @ApiOkResponse({ type: RecordBoundariesTransferDestinationViewResponseDto })
  @ApiConflictResponse({ description: 'TRANSFER.STATE.CONFLICT' })
  @ApiUnprocessableEntityResponse({
    description: 'TRANSFER.DESTINATION.INVALID',
  })
  destinationDecision(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RecordBoundariesTransferDestinationDecisionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.destinationDecision(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
      dto,
    );
  }

  @Get(':id')
  @Roles(...recordBoundaryRoles(TRANSFER_OPS.READ))
  @ApiOperation({
    summary:
      'Read one transfer: the source school view, or the packet view for the destination',
  })
  @ApiOkResponse({ type: RecordBoundariesTransferSourceViewResponseDto })
  read(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.read(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
    );
  }
}
