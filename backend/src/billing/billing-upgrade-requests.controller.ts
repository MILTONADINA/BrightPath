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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BillingUpgradeRequestsService } from './billing-upgrade-requests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateUpgradeRequestDto,
  ReviewUpgradeRequestDto,
} from './dto/upgrade-request.dto';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/**
 * Plan-upgrade requests: tenant admins create, owners review. tenant_id and
 * requester are always taken from the JWT.
 */
@ApiTags('Billing')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingUpgradeRequestsController {
  constructor(private readonly svc: BillingUpgradeRequestsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  private tenant(req: RoleScopedRequest): string {
    return requireTenantId(req.user?.tenant_id);
  }

  @Post('upgrade-requests')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
  @ApiOperation({ summary: 'Raise a plan-upgrade request for your tenant' })
  create(@Req() req: RoleScopedRequest, @Body() dto: CreateUpgradeRequestDto) {
    return this.svc.create(this.sub(req), dto, this.tenant(req));
  }

  @Get('owner/upgrade-requests')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'List plan-upgrade requests for your tenant' })
  list(@Req() req: RoleScopedRequest) {
    return this.svc.listForOwner(this.sub(req), this.tenant(req));
  }

  @Post('owner/upgrade-requests/:id/review')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Approve or reject a plan-upgrade request' })
  @ApiParam({ name: 'id', format: 'uuid' })
  review(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewUpgradeRequestDto,
  ) {
    return this.svc.review(this.sub(req), id, dto, this.tenant(req));
  }
}
