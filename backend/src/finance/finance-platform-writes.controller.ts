import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import {
  CreateFeeProfileDto,
  CreateTenantInvoiceDto,
} from './dto/finance-writes.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePlatformWritesController {
  constructor(private readonly writes: FinancePlatformWritesService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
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
    return this.writes.deleteSubscriptionPlan(this.sub(req), planId);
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
}
