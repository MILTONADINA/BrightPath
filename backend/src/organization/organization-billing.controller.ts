import {
  Controller,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { OrganizationPlanWriteService } from './organization-plan-write.service';
import { OrganizationTransferWriteService } from './organization-transfer-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';
import { ChangePlanDto, CancelPlanDto } from './dto/change-plan.dto';
import { DecideTransferDto } from './dto/decide-transfer.dto';
import { OrganizationTenantRootGuard } from './organization-tenant-root.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { OrganizationPlanCheckoutService } from './organization-plan-checkout.service';

/**
 * Caller-tenant subscription-plan changes and principal-transfer-request
 * decisions. Kept in its own controller to stay within the 150-line controller
 * god-file limit. tenant_id is always derived from the JWT, never the body.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
export class OrganizationBillingController {
  constructor(
    private readonly planWrite: OrganizationPlanWriteService,
    private readonly transferWrite: OrganizationTransferWriteService,
    private readonly planCheckout: OrganizationPlanCheckoutService,
  ) {}

  @Post('plan/upgrade')
  @SkipSubscription()
  @UseGuards(OrganizationTenantRootGuard)
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Upgrade the caller tenant's subscription plan" })
  @ApiResponse({ status: 200, description: 'Plan upgraded' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  upgradePlan(@CurrentUser() user: AuthUser, @Body() dto: ChangePlanDto) {
    this.requireTenant(user);
    return this.planCheckout.requestUpgrade(
      user.tenant_id!,
      dto.planId,
      dto.billingCycle,
    );
  }

  @Post('plan/downgrade')
  @UseGuards(OrganizationTenantRootGuard)
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Downgrade the caller tenant's subscription plan" })
  @ApiResponse({ status: 200, description: 'Plan downgraded' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  downgradePlan(@CurrentUser() user: AuthUser, @Body() dto: ChangePlanDto) {
    this.requireTenant(user);
    return this.planWrite.changePlan(
      user.tenant_id!,
      dto.planId,
      dto.billingCycle,
    );
  }

  @Post('plan/cancel')
  @UseGuards(OrganizationTenantRootGuard)
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: "Cancel the caller tenant's subscription plan" })
  @ApiResponse({ status: 200, description: 'Cancellation scheduled' })
  @ApiResponse({ status: 404, description: 'No active subscription' })
  cancelPlan(@CurrentUser() user: AuthUser, @Body() dto: CancelPlanDto) {
    this.requireTenant(user);
    return this.planWrite.cancelPlan(user.tenant_id!, user.sub, dto.reason);
  }

  @Post('transfer-requests/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Cancel a pending principal-transfer request' })
  @ApiParam({ name: 'id', description: 'Transfer request id (uuid)' })
  @ApiResponse({ status: 200, description: 'Request cancelled' })
  @ApiResponse({ status: 404, description: 'Request not found' })
  cancelTransfer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    this.requireTenant(user);
    return this.transferWrite.cancelTransferRequest(
      id,
      user.tenant_id!,
      user.sub,
    );
  }

  @Post('transfer-requests/:id/decide')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({ summary: 'Approve or reject a principal-transfer request' })
  @ApiParam({ name: 'id', description: 'Transfer request id (uuid)' })
  @ApiResponse({ status: 200, description: 'Decision recorded' })
  @ApiResponse({ status: 404, description: 'Request not found' })
  decideTransfer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecideTransferDto,
  ) {
    this.requireTenant(user);
    return this.transferWrite.decideTransferRequest(
      id,
      user.tenant_id!,
      user.sub,
      dto.approved,
    );
  }

  private requireTenant(user: AuthUser): void {
    if (!user.tenant_id) {
      throw new BadRequestException('Tenant ID required');
    }
  }
}
