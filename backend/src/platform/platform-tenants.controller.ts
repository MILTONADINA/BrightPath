import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PlatformService } from './platform.service';
import { PlatformTenantsService } from './platform-tenants.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { UpsertTenantSubscriptionDto } from './dto/upsert-tenant-subscription.dto';
import { CreateTenantDto } from './dto/create-tenant.dto';
import {
  UpdateTenantDto,
  UpsertSubscriptionPlanDto,
} from './dto/update-tenant.dto';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformTenantsController {
  constructor(
    private readonly platformService: PlatformService,
    private readonly tenantsService: PlatformTenantsService,
  ) {}

  @Get('tenants')
  @ApiOperation({ summary: 'List all tenants' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenants() {
    return this.platformService.getTenants();
  }

  @Post('tenants')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a new tenant (platform admin)' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async createTenant(@Body() dto: CreateTenantDto) {
    return this.tenantsService.createTenant(dto);
  }

  @Delete('tenants/:id')
  @ApiOperation({ summary: 'Delete a tenant (platform admin)' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async deleteTenant(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantsService.deleteTenant(id);
  }

  @Get('tenants/:id')
  @ApiOperation({ summary: 'Get tenant by ID' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantById(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantById(id);
  }

  @Patch('tenants/:id')
  @ApiOperation({ summary: 'Update a tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async updateTenant(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateTenantDto,
  ) {
    return this.platformService.updateTenant(id, data, req.user?.sub);
  }

  @Get('tenants/:id/analytics')
  @ApiOperation({ summary: 'Get analytics for a specific tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantAnalytics(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformService.getTenantAnalytics(id);
  }

  @Get('tenants/:id/principal-user')
  @ApiOperation({ summary: "Resolve a tenant's principal user" })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantPrincipalUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenantsService.getTenantPrincipalUser(id);
  }

  @Get('plans')
  @ApiOperation({ summary: 'Get all subscription plans' })
  @Roles(
    UserRole.SCHOOL_ADMIN,
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.PLATFORM_ADMIN,
  )
  async getAllPlans() {
    return this.platformService.getAllPlans();
  }

  @Post('subscription-plans')
  @ApiOperation({ summary: 'Create or update a subscription plan' })
  @Roles(UserRole.PLATFORM_ADMIN)
  upsertSubscriptionPlan(@Body() plan: UpsertSubscriptionPlanDto) {
    return this.platformService.upsertSubscriptionPlan(
      plan as unknown as Record<string, unknown>,
    );
  }

  @Get('tenants/:tenantId/subscription')
  @ApiOperation({ summary: 'Get subscription for a tenant' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
  ) {
    return this.platformService.getTenantSubscription(tenantId);
  }

  @Post('tenants/:tenantId/subscription')
  @ApiOperation({ summary: 'Create or update tenant subscription' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async upsertTenantSubscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: UpsertTenantSubscriptionDto,
  ) {
    return this.platformService.upsertTenantSubscription(tenantId, dto);
  }
}
