import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinancePaymentGatewaysService } from './finance-payment-gateways.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaymentTransactionQueryDto } from './dto/payment-transaction-query.dto';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
import { CursorListQueryDto } from '../common/dto/cursor-list-query.dto';
import { ApiCursorPage } from './dto/finance-cursor-pages.dto';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentGatewaysController {
  constructor(private readonly service: FinancePaymentGatewaysService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get('payment-gateways')
  @Roles(...FIN_ROLES)
  @ApiCursorPage('List payment gateways (cursor page)', 'gateway')
  listGateways(
    @Req() req: RoleScopedRequest,
    @Query() query: CursorListQueryDto,
  ) {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'A tenant-wide finance role is required to view payment gateway configuration',
    );
    return this.service.gatewayPage(this.sub(req), query);
  }

  @Get('payment-transactions')
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Gateway transaction feed (from recorded payments)',
  })
  listTransactions(
    @Req() req: RoleScopedRequest,
    @Query() query: PaymentTransactionQueryDto = {},
  ) {
    return this.service.listTransactions(
      this.sub(req),
      {
        status: query.status,
        invoiceId: query.invoice_id,
        limit: query.limit,
        after: query.after,
      },
      req.organizationScope,
    );
  }
}
