import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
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
import { Request } from 'express';
import { BillingPaymentMethodsService } from './billing-payment-methods.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const PM_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.OWNER,
  UserRole.PRINCIPAL,
];

/**
 * Caller-tenant subscription payment methods: remove (soft-delete) and
 * set-default. tenant_id always from the JWT.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('organization/billing/payment-methods')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingPaymentMethodsController {
  constructor(private readonly svc: BillingPaymentMethodsService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(...PM_ROLES)
  @ApiOperation({ summary: 'Remove a stored payment method' })
  @ApiParam({ name: 'id', format: 'uuid' })
  remove(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.svc.remove(this.sub(req), id);
  }

  @Post(':id/set-default')
  @HttpCode(HttpStatus.OK)
  @Roles(...PM_ROLES)
  @ApiOperation({ summary: 'Make a payment method the tenant default' })
  @ApiParam({ name: 'id', format: 'uuid' })
  setDefault(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.svc.setDefault(this.sub(req), id);
  }
}
