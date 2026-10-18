import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { OwnerBillingService } from './owner-billing.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrincipalTransferRequestDto } from './dto/principal-transfer-request.dto';
import { OverageInvoiceDto } from './dto/overage-invoice.dto';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { OwnerPlanInstanceDto } from './dto/owner-plan-instance.dto';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Owner-only eligible-principals / principal-transfer / live-usage endpoints.
 * Sibling of OwnerSchoolsController kept separate to stay within the controller
 * god-file line limit. All routes are OWNER-scoped and derive tenant from JWT.
 */
@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('owner')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerBillingController {
  constructor(private readonly billing: OwnerBillingService) {}

  @Get('plan-instances')
  @ApiOperation({ summary: 'List the tenant plan instances (optional status)' })
  @ApiOkResponse({ type: OwnerPlanInstanceDto, isArray: true })
  @Roles(UserRole.OWNER)
  listPlanInstances(
    @Req() req: Request,
    @Query('status') status?: string,
    @Query('limit') limit?: string,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const n = limit ? parseInt(limit, 10) : undefined;
    return this.billing.listPlanInstances(
      tenantId,
      status,
      Number.isNaN(n) ? undefined : n,
    );
  }

  @Get('schools/:schoolId/eligible-principals')
  @ApiOperation({ summary: 'Principals eligible to take over a school' })
  @Roles(UserRole.OWNER)
  getEligiblePrincipals(
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.billing.getEligiblePrincipals(schoolId, tenantId);
  }

  @Get('principal-transfer-requests')
  @ApiOperation({
    summary: "List the caller tenant's principal-transfer requests",
  })
  @Roles(UserRole.OWNER)
  listPrincipalTransferRequests(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.billing.listPrincipalTransferRequests(tenantId);
  }

  @Post('principal-transfer-requests')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Request a principal transfer for a school' })
  @Roles(UserRole.OWNER)
  createPrincipalTransferRequest(
    @Body() dto: PrincipalTransferRequestDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.billing.createPrincipalTransferRequest(dto, tenantId);
  }

  @Get('usage/metrics')
  @ApiOperation({ summary: 'Live usage metrics for the owner tenant' })
  @Roles(UserRole.OWNER)
  getUsageMetrics(@Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.billing.getUsageMetrics(tenantId);
  }

  @Post('billing/overage-invoice')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Generate a draft overage invoice for a sub-tenant',
  })
  @Roles(UserRole.OWNER)
  generateOverageInvoice(@Body() dto: OverageInvoiceDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.billing.generateOverageInvoice(tenantId, dto);
  }

  @Post('billing/generate-invoice')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Generate a draft invoice for a single plan instance',
  })
  @Roles(UserRole.OWNER)
  generateInvoice(@Body() dto: GenerateInvoiceDto, @Req() req: Request) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.billing.generateInvoice(tenantId, dto);
  }
}
