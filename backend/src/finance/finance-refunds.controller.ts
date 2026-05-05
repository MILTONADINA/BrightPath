import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { RefundsService } from './refunds.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateRefundDto } from './dto/create-refund.dto';
import { ApproveRefundDto } from './dto/approve-refund.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceRefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  @Post('refunds')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Request a refund for a payment' })
  @ApiResponse({ status: 201, description: 'Refund request created' })
  @ApiResponse({ status: 400, description: 'Invalid refund amount or payment' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async createRefund(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateRefundDto,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.create(tenantId, req.user.sub, dto);
  }

  @Get('refunds')
  @ApiOperation({ summary: 'List refunds' })
  @ApiResponse({ status: 200, description: 'List of refunds' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async findAllRefunds(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    const limit = pagination.limit ?? 25;
    const page = pagination.page ?? 1;
    return this.refundsService.findAll(tenantId, {
      status,
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  @Get('refunds/:id')
  @ApiOperation({ summary: 'Get a refund by ID' })
  @ApiResponse({ status: 200, description: 'Refund details' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async findOneRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.findOne(id, tenantId);
  }

  @Post('refunds/:id/approve')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Approve a pending refund' })
  @ApiResponse({ status: 200, description: 'Refund approved' })
  @ApiResponse({ status: 400, description: 'Refund is not in pending status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async approveRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: ApproveRefundDto,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.approve(id, tenantId, req.user.sub);
  }

  @Post('refunds/:id/reject')
  @ApiOperation({ summary: 'Reject a pending refund' })
  @ApiResponse({ status: 200, description: 'Refund rejected' })
  @ApiResponse({ status: 400, description: 'Refund is not in pending status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async rejectRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveRefundDto,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.reject(id, tenantId, req.user.sub, dto.notes);
  }

  @Post('refunds/:id/process')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Process an approved refund' })
  @ApiResponse({ status: 200, description: 'Refund processed' })
  @ApiResponse({ status: 400, description: 'Refund is not in approved status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async processRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.process(id, tenantId, req.user.sub);
  }

  @Delete('refunds/:id')
  @ApiOperation({ summary: 'Soft-delete a refund' })
  @ApiResponse({ status: 200, description: 'Refund deleted' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN)
  async deleteRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.softDelete(id, tenantId, req.user.sub);
  }
}
