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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS as OPS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import { RecordBoundaryStatementReceiptService } from './statement-receipt.service';
import {
  RecordBoundaryReceiptCorrectDto,
  RecordBoundaryReceiptDeliverDto,
  RecordBoundaryReceiptDeliveryResponseDto,
  RecordBoundaryReceiptIssueDto,
  RecordBoundaryReceiptResponseDto,
} from './dto/statement-receipt.dto';

const CONFLICTS =
  'STATEMENT.RECEIPT.SETTLEMENT_NOT_AUTHENTICATED, STATEMENT.RECEIPT.NOT_CURRENT or STATEMENT.RECEIPT.NO_CHANGE';

/** Receipts from authenticated settlements only (FR-034). Grants are empty: every route answers 403. */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'STATEMENT.RECEIPT.NOT_APPROVED, STATEMENT.RECEIPT.RECIPIENT_NOT_AUTHORIZED or no grant',
})
@ApiNotFoundResponse({ description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)' })
@Controller('finance/statement-receipts')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundaryStatementReceiptController {
  constructor(private readonly receipts: RecordBoundaryStatementReceiptService) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.STATEMENT_RECEIPT_ISSUE))
  @Throttle({ long: { ttl: 60_000, limit: 30 } })
  @ApiOperation({ summary: 'Issue the content-addressed receipt of one authenticated settlement' })
  @ApiCreatedResponse({ type: RecordBoundaryReceiptResponseDto })
  @ApiConflictResponse({ description: CONFLICTS })
  issue(@Req() req: RoleScopedRequest, @Body() dto: RecordBoundaryReceiptIssueDto) {
    return this.receipts.issue(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post(':id/corrections')
  @Roles(...recordBoundaryRoles(OPS.STATEMENT_RECEIPT_CORRECT))
  @Throttle({ long: { ttl: 60_000, limit: 30 } })
  @ApiOperation({ summary: 'Issue a linked corrected version of the latest receipt' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecordBoundaryReceiptResponseDto })
  @ApiConflictResponse({ description: CONFLICTS })
  correct(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordBoundaryReceiptCorrectDto,
  ) {
    return this.receipts.correct(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }

  @Post(':id/deliveries')
  @Roles(...recordBoundaryRoles(OPS.STATEMENT_RECEIPT_DELIVER))
  @Throttle({ long: { ttl: 60_000, limit: 30 } })
  @ApiOperation({ summary: 'Queue one recipient delivery; never changes settlement state' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecordBoundaryReceiptDeliveryResponseDto })
  @ApiConflictResponse({ description: 'STATEMENT.RECEIPT.NOT_CURRENT' })
  deliver(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordBoundaryReceiptDeliverDto,
  ) {
    return this.receipts.deliver(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }

  @Get('deliveries/:deliveryId')
  @Roles(...recordBoundaryRoles(OPS.STATEMENT_RECEIPT_READ))
  @Throttle({ long: { ttl: 60_000, limit: 120 } })
  @ApiOperation({ summary: "A recipient's delivered receipt; the recipient's authority is re-proved" })
  @ApiParam({ name: 'deliveryId', format: 'uuid' })
  @ApiOkResponse({ type: RecordBoundaryReceiptResponseDto })
  delivered(
    @Req() req: RoleScopedRequest,
    @Param('deliveryId', ParseUUIDPipe) deliveryId: string,
  ) {
    return this.receipts.getDelivered(requestActorId(req), requestTenantId(req), deliveryId);
  }

  @Get(':id')
  @Roles(...recordBoundaryRoles(OPS.STATEMENT_RECEIPT_READ))
  @Throttle({ long: { ttl: 60_000, limit: 120 } })
  @ApiOperation({ summary: 'One receipt version with its lineage' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecordBoundaryReceiptResponseDto })
  get(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.receipts.get(requestTenantId(req), requestRoleScope(req), id);
  }
}
