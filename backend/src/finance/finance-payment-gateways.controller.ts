import {
  Controller,
  Get,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentGatewaysController {
  constructor(private readonly service: FinancePaymentGatewaysService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('payment-gateways')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'List payment gateways with enablement/config state',
  })
  listGateways(@Req() req: Request) {
    return this.service.listGateways(this.sub(req));
  }

  @Get('payment-transactions')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Gateway transaction feed (from recorded payments)',
  })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'invoice_id', required: false })
  @ApiQuery({ name: 'limit', required: false })
  listTransactions(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('invoice_id', new ParseUUIDPipe({ optional: true }))
    invoiceId?: string,
    @Query('limit') limit?: string,
  ) {
    const n = limit ? parseInt(limit, 10) : 100;
    return this.service.listTransactions(this.sub(req), {
      status,
      invoiceId,
      limit: Number.isNaN(n) ? 100 : n,
    });
  }
}
