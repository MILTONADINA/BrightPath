import {
  Controller,
  Post,
  Delete,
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
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import {
  CreateFeeProfileDto,
  CreateTenantInvoiceDto,
  RecordSubscriptionPaymentDto,
} from './dto/finance-writes.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePlatformWritesController {
  constructor(private readonly writes: FinancePlatformWritesService) {}

  private sub(req: Request): string {
    return requireActorId(req.user?.sub);
  }

  @Post('fee-profiles')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({ summary: 'Create a fee profile' })
  createFeeProfile(@Req() req: Request, @Body() dto: CreateFeeProfileDto) {
    return this.writes.createFeeProfile(this.sub(req), dto);
  }

  @Delete('subscription-plans/:planId')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Delete a subscription plan (platform admin)' })
  @ApiParam({ name: 'planId', format: 'uuid' })
  deletePlan(
    @Req() req: Request,
    @Param('planId', ParseUUIDPipe) planId: string,
  ) {
    return this.writes.deleteSubscriptionPlan(
      this.sub(req),
      req.user?.tenant_id,
      planId,
    );
  }

  @Post('tenants/:tenantId/invoices')
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Generate a subscription invoice for a tenant' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  createTenantInvoice(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreateTenantInvoiceDto,
  ) {
    return this.writes.createTenantInvoice(tenantId, dto, Date.now());
  }

  @Post('invoices/:id/payments')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Record a payment against a subscription invoice' })
  @ApiParam({ name: 'id', format: 'uuid' })
  recordSubscriptionPayment(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordSubscriptionPaymentDto,
  ) {
    return this.writes.recordSubscriptionPayment(this.sub(req), id, dto);
  }
}
