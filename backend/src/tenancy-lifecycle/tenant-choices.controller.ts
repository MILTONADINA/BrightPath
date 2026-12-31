import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { OperatorPickerGuard } from '../platform/operator-picker.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  TenancyLifecycleTenantChoicesDto,
  TenancyLifecycleTenantSearchQueryDto,
} from './dto/tenant-choices.dto';

/**
 * FR-008b AC4: the tenant picker of the operator screens. Id, name and domain
 * only, keyset-paged by id; a live stored operator grant and no support
 * session.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'OPERATION.NOT_PERMITTED' })
@Controller('platform/tenant-choices')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard, OperatorPickerGuard)
export class TenantChoicesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Tenants an operator screen may choose from' })
  @ProjectedResponse(TenancyLifecycleTenantChoicesDto)
  async list(@Query() query: TenancyLifecycleTenantSearchQueryDto) {
    const take = query.limit ?? 100;
    const search = query.search?.trim();
    const rows = await this.prisma.tenants.findMany({
      where: {
        ...(query.after ? { id: { gt: query.after } } : {}),
        ...(search
          ? { name: { contains: search, mode: 'insensitive' as const } }
          : {}),
      },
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
}
