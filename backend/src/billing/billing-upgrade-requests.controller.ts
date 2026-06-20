import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { BillingUpgradeRequestsService } from './billing-upgrade-requests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateUpgradeRequestDto,
  ReviewUpgradeRequestDto,
} from './dto/upgrade-request.dto';

/**
 * Plan-upgrade requests: tenant admins create, owners review. tenant_id and
 * requester are always taken from the JWT.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingUpgradeRequestsController {
  constructor(private readonly svc: BillingUpgradeRequestsService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Post('upgrade-requests')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
  @ApiOperation({ summary: 'Raise a plan-upgrade request for your tenant' })
  create(@Req() req: Request, @Body() dto: CreateUpgradeRequestDto) {
    return this.svc.create(this.sub(req), dto);
  }

  @Get('owner/upgrade-requests')
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'List plan-upgrade requests for your tenant' })
  list(@Req() req: Request) {
    return this.svc.listForOwner(this.sub(req));
  }

  @Post('owner/upgrade-requests/:id/review')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Approve or reject a plan-upgrade request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  review(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewUpgradeRequestDto,
  ) {
    return this.svc.review(this.sub(req), id, dto);
  }
}
