import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { requestGrantPrincipalId } from '../common/request-identity';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  TenancyLifecycleTenantChoicesDto,
  TenancyLifecycleTenantChoicesQueryDto,
  TenancyLifecycleChosenSubscriptionDto,
} from './dto/tenant-choices.dto';

/**
 * FR-008b AC4: the pickers of the operator screens. A live stored operator
 * grant, a signed roster duty (trial start or suspend) and no support session.
 * Tenants answer id, name and domain only, keyset-paged by id.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'OPERATION.NOT_PERMITTED' })
@Controller('platform/tenant-choices')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class TenantChoicesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: TenancyLifecycleAuthority,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Tenants an operator screen may choose from' })
  @ProjectedResponse(TenancyLifecycleTenantChoicesDto)
  async list(
    @Query() query: TenancyLifecycleTenantChoicesQueryDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    // Either duty's screen needs the picker; neither duty, no tenant names.
    try {
      await this.authority.assertGranted(actor, 'saas.trial.start');
    } catch {
      await this.authority.assertGranted(actor, 'saas.suspend');
    }
    const take = query.limit ?? 100;
    const rows = await this.prisma.tenants.findMany({
      where: query.after ? { id: { gt: query.after } } : {},
      orderBy: { id: 'asc' },
      select: { id: true, name: true, domain: true },
      take: take + 1,
    });
    const items = rows.slice(0, take);
    return {
      items,
      pagination: 'LIVE_KEYSET' as const,
      next_cursor: rows.length > take ? items[items.length - 1].id : null,
    };
  }

  @Get(':tenantId/subscription')
  @ApiOperation({ summary: 'The subscription a suspension may name' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ProjectedResponse(TenancyLifecycleChosenSubscriptionDto)
  async subscription(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: Request,
  ) {
    await this.authority.assertGranted(
      requestGrantPrincipalId(req),
      'saas.suspend',
    );
    const row = await this.prisma.tenant_subscription.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true, status: true },
    });
    return { subscription: row };
  }
}
