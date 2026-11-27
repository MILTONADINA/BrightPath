import {
  Controller,
  Post,
  Put,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiParam,
  ApiResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceInvoiceActionsService } from './finance-invoice-actions.service';
import { SendInvoiceReminderDto } from './dto/send-invoice-reminder.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';
import { VerifyReceiptStatusDto } from './dto/verify-receipt-status.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceInvoiceActionsController {
  constructor(private readonly actions: FinanceInvoiceActionsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  private idempotencyKey(req: RoleScopedRequest): string | undefined {
    const headers = req.headers ?? {};
    const value = headers['idempotency-key'] ?? headers['x-idempotency-key'];
    return Array.isArray(value) ? value[0] : value;
  }

  @Post('invoices/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Cancel an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  cancel(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.actions.cancelInvoice(this.sub(req), id, req.organizationScope);
  }

  @Put('invoices/:id/void')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Void / write off an invoice with a reason' })
  @ApiParam({ name: 'id', format: 'uuid' })
  void(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoidInvoiceDto,
  ) {
    return this.actions.voidInvoice(
      this.sub(req),
      id,
      dto,
      req.organizationScope,
    );
  }

  @Post('invoices/:id/send-reminder')
  @HttpCode(HttpStatus.OK)
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Send (log) a payment reminder for an invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  sendReminder(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendInvoiceReminderDto,
  ) {
    return this.actions.sendReminder(
      this.sub(req),
      id,
      dto,
      this.idempotencyKey(req),
      req.organizationScope,
    );
  }

  @Patch('receipts/:id/verify')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Verify / reject a payment receipt' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse()
  @ApiResponse({ status: 409, description: 'Live or applied payment reversal' })
  verifyReceipt(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyReceiptStatusDto,
  ) {
    return this.actions.verifyReceipt(
      this.sub(req),
      id,
      dto,
      req.organizationScope,
    );
  }
}
