import {
  Controller,
  Post,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { RefundsService } from './refunds.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApproveRefundDto } from './dto/approve-refund.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceRefundsWorkflowController {
  constructor(private readonly refundsService: RefundsService) {}

  @Post('refunds/:id/approve')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Approve a pending refund' })
  @ApiResponse({ status: 200, description: 'Refund approved' })
  @ApiResponse({ status: 400, description: 'Refund is not in pending status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @LegacyFinanceWriterRoute()
  async approveRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: ApproveRefundDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.refundsService.approve(
      id,
      tenantId,
      req.user.sub,
      req.organizationScope,
    );
  }

  @Post('refunds/:id/reject')
  @ApiOperation({ summary: 'Reject a pending refund' })
  @ApiResponse({ status: 200, description: 'Refund rejected' })
  @ApiResponse({ status: 400, description: 'Refund is not in pending status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @LegacyFinanceWriterRoute()
  async rejectRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveRefundDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.refundsService.reject(
      id,
      tenantId,
      req.user.sub,
      dto.notes,
      req.organizationScope,
    );
  }

  @Post('refunds/:id/process')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Process an approved refund' })
  @ApiResponse({ status: 200, description: 'Refund processed' })
  @ApiResponse({ status: 400, description: 'Refund is not in approved status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @LegacyFinanceWriterRoute()
  async processRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.refundsService.process(
      id,
      tenantId,
      req.user.sub,
      req.organizationScope,
    );
  }

  @Delete('refunds/:id')
  @ApiOperation({ summary: 'Soft-delete a refund' })
  @ApiResponse({ status: 200, description: 'Refund deleted' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN)
  @LegacyFinanceWriterRoute()
  async deleteRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.refundsService.softDelete(
      id,
      tenantId,
      req.user.sub,
      req.organizationScope,
    );
  }
}
