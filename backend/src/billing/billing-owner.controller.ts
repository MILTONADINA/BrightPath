import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { BillingUsageHistoryService } from './billing-usage-history.service';
import { BillingCustomerOrgsService } from './billing-customer-orgs.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateCustomerOrganizationDto,
  UpdateCustomerOrganizationDto,
} from './dto/customer-organization.dto';

/**
 * Owner-scoped billing reads/writes: historical usage time-series and
 * customer-organization creation. tenant_id always from the JWT.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingOwnerController {
  constructor(
    private readonly usage: BillingUsageHistoryService,
    private readonly customerOrgs: BillingCustomerOrgsService,
  ) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('owner/usage/history')
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Recent usage snapshots for the owner tenant' })
  usageHistory(@Req() req: Request) {
    return this.usage.history(this.sub(req));
  }

  @Get('owner/customer-organizations')
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  @ApiOperation({
    summary: 'List the owner tenant customer organizations with billing info',
  })
  listCustomerOrganizations(@Req() req: Request) {
    return this.customerOrgs.list(this.sub(req));
  }

  @Post('organizations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Create a customer organization with billing info' })
  createOrganization(
    @Req() req: Request,
    @Body() dto: CreateCustomerOrganizationDto,
  ) {
    return this.customerOrgs.create(this.sub(req), dto);
  }

  @Patch('organizations/:id')
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Update a customer organization' })
  updateOrganization(
    @Req() req: Request,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCustomerOrganizationDto,
  ) {
    return this.customerOrgs.update(this.sub(req), id, dto);
  }
}
