import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { FinancePayerPaymentsService } from './finance-payer-payments.service';
import { PAYMENT_ROUTE_ROLES } from './payment-route-roles';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/payer/payments')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePayerPaymentsController {
  constructor(private readonly payments: FinancePayerPaymentsService) {}

  @Get(':id')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Read an own/family payment status' })
  @ApiParam({ name: 'id', format: 'uuid' })
  status(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.status(
      requireActorId(req.user?.sub),
      id,
      req.authorizedRoles ?? [],
    );
  }

  @Get(':id/receipt')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Download an own/family payment receipt' })
  @ApiParam({ name: 'id', format: 'uuid' })
  receipt(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.payments.receipt(
      requireActorId(req.user?.sub),
      id,
      req.authorizedRoles ?? [],
    );
  }
}
