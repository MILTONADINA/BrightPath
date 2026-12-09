import {
  Body,
  Controller,
  Delete,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SavePlatformSettingItemDto } from './dto/save-platform-setting-item.dto';
import { PlatformSettingsJsonService } from './platform-settings-json.service';
import { OpaqueRouteIdPipe } from '../common/validation/route-id.pipe';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/settings')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class PlatformSettingsItemsController {
  constructor(private readonly settings: PlatformSettingsJsonService) {}

  @Put(':key/items/:itemId')
  @ApiOperation({ summary: 'Atomically upsert one array-valued setting item' })
  upsertItem(
    @Param('key') key: string,
    @Param('itemId', OpaqueRouteIdPipe) itemId: string,
    @Body() dto: SavePlatformSettingItemDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? null;
    return this.settings.upsertArrayItem(tenantId, key, itemId, dto.item);
  }

  @Delete(':key/items/:itemId')
  @ApiOperation({ summary: 'Atomically delete one array-valued setting item' })
  deleteItem(
    @Param('key') key: string,
    @Param('itemId', OpaqueRouteIdPipe) itemId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? null;
    return this.settings.deleteArrayItem(tenantId, key, itemId);
  }
}
