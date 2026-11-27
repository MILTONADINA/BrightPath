import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { OwnerDirectoryPageQueryDto } from './dto/owner-directory-page-query.dto';
import { OwnerDirectoryPagesService } from './owner-directory-pages.service';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('Owner')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('owner/directory-pages')
@UseGuards(SupabaseGuard, RolesGuard)
export class OwnerDirectoryPagesController {
  constructor(private readonly pages: OwnerDirectoryPagesService) {}

  @Get('organizations')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Cursor-paginated owner organizations' })
  async organizations(
    @Req() req: Request,
    @Query() query: OwnerDirectoryPageQueryDto,
  ) {
    const page = await this.pages.organizations(
      requireTenantId(req.user?.tenant_id),
      query,
    );
    return { success: true, ...page };
  }

  @Get('organizations/:id/schools')
  @Roles(UserRole.OWNER)
  @ApiOperation({ summary: 'Cursor-paginated schools under an organization' })
  async schools(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Query() query: OwnerDirectoryPageQueryDto,
  ) {
    const page = await this.pages.schools(
      id,
      requireTenantId(req.user?.tenant_id),
      query,
    );
    return { success: true, ...page };
  }
}
