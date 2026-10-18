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
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BillingUsageHistoryService } from './billing-usage-history.service';
import { BillingCustomerOrgsService } from './billing-customer-orgs.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateCustomerOrganizationDto,
  UpdateCustomerOrganizationDto,
} from './dto/customer-organization.dto';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Owner-scoped billing reads/writes: historical usage time-series and
 * customer-organization creation. tenant_id always from the JWT.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingOwnerController {
  constructor(
    private readonly usage: BillingUsageHistoryService,
    private readonly customerOrgs: BillingCustomerOrgsService,
  ) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  private tenant(req: RoleScopedRequest): string {
    return requireTenantId(req.user?.tenant_id);
  }

  @Get('owner/usage/history')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Recent usage snapshots for the owner tenant' })
  usageHistory(@Req() req: RoleScopedRequest) {
    return this.usage.history(this.sub(req), this.tenant(req));
  }

  @Get('owner/customer-organizations')
  @Roles(UserRole.OWNER)
  @ApiOperation({
    summary: 'List the owner tenant customer organizations with billing info',
  })
  listCustomerOrganizations(@Req() req: RoleScopedRequest) {
    return this.customerOrgs.list(this.sub(req), this.tenant(req));
  }

  @Post('organizations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Create a customer organization with billing info' })
  createOrganization(
    @Req() req: RoleScopedRequest,
    @Body() dto: CreateCustomerOrganizationDto,
  ) {
    return this.customerOrgs.create(this.sub(req), dto, this.tenant(req));
  }

  @Patch('organizations/:id')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Update a customer organization' })
  updateOrganization(
    @Req() req: RoleScopedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCustomerOrganizationDto,
  ) {
    return this.customerOrgs.update(this.sub(req), id, dto, this.tenant(req));
  }
}
