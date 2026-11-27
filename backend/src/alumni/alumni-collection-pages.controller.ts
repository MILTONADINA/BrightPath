import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AlumniCollectionPagesService } from './alumni-collection-pages.service';
import {
  AlumniDonationPageQueryDto,
  AlumniEventPageQueryDto,
} from './dto/alumni-collection-page-query.dto';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('alumni/collection-pages')
@UseGuards(SupabaseGuard, RolesGuard)
export class AlumniCollectionPagesController {
  constructor(private readonly pages: AlumniCollectionPagesService) {}

  @Get('donations')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Cursor-paginated alumni donations' })
  async donations(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniDonationPageQueryDto,
  ) {
    const page = await this.pages.donations(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
      query,
    );
    return { success: true, ...page };
  }

  @Get('events')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Cursor-paginated alumni events' })
  async events(
    @Req() req: RoleScopedRequest,
    @Query() query: AlumniEventPageQueryDto,
  ) {
    const page = await this.pages.events(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
      query,
    );
    return { success: true, ...page };
  }
}
