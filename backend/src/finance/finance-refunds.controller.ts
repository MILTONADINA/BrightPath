import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Headers,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiOkResponse,
  ApiBearerAuth,
  ApiHeader,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { RefundsService } from './refunds.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateRefundDto } from './dto/create-refund.dto';
import { CreateFullRefundDto } from './dto/create-full-refund.dto';
import { RefundsQueryDto } from './dto/finance-list-query.dto';
import {
  RefundMutationResponseDto,
  RefundPageResponseDto,
} from './dto/finance-paged-response.dto';
import { requireRefundIdempotencyKey } from './refund-idempotency.helper';
import { requireTenantId } from '../common/require-tenant-id';
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceRefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  @Post('refunds/full')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({
    summary: 'Request a full refund using current refundable headroom',
  })
  @ApiHeader({
    name: 'idempotency-key',
    required: true,
    description: 'Stable key in the form refund:<payment UUID>:<operation id>',
  })
  @ApiResponse({
    status: 201,
    description: 'Refund request created',
    type: RefundMutationResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Payment has no refundable headroom',
  })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async createFullRefund(
    @Request() req: RoleScopedRequest,
    @Body() dto: CreateFullRefundDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    if (!tenantId) throw new BadRequestException('Tenant not found');
    const key = requireRefundIdempotencyKey(dto.payment_id, operationKey);
    return this.refundsService.createFull(
      tenantId,
      req.user.sub,
      dto,
      req.organizationScope,
      key,
    );
  }

  @Post('refunds')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Request a refund for a payment' })
  @ApiHeader({
    name: 'idempotency-key',
    required: true,
    description: 'Stable key in the form refund:<payment UUID>:<operation id>',
  })
  @ApiResponse({ status: 201, description: 'Refund request created' })
  @ApiResponse({ status: 400, description: 'Invalid refund amount or payment' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async createRefund(
    @Request() req: RoleScopedRequest,
    @Body() dto: CreateRefundDto,
    @Headers('idempotency-key') operationKey?: string,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    if (!tenantId) throw new BadRequestException('Tenant not found');
    const key = requireRefundIdempotencyKey(dto.payment_id, operationKey);
    return this.refundsService.create(
      tenantId,
      req.user.sub,
      dto,
      req.organizationScope,
      key,
    );
  }

  @Get('refunds')
  @ApiOperation({ summary: 'List refunds' })
  @ApiOkResponse({ type: RefundPageResponseDto })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async findAllRefunds(
    @Request() req: RoleScopedRequest,
    @Query() query: RefundsQueryDto,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    if (!tenantId) throw new BadRequestException('Tenant not found');
    const limit = query.limit ?? 25;
    return this.refundsService.findAll(
      tenantId,
      {
        status: query.status,
        take: limit,
        after: query.after,
      },
      req.organizationScope,
    );
  }

  @Get('refunds/:id')
  @ApiOperation({ summary: 'Get a refund by ID' })
  @ApiResponse({ status: 200, description: 'Refund details' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async findOneRefund(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.findOne(id, tenantId, req.organizationScope);
  }
}
