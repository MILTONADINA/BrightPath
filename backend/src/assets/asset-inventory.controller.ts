import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  HttpCode,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import {
  AssetJourneyAdmissionGuard,
  AssetJourneyOperation,
} from './journeys/asj-admission.guard';
import {
  INVENTORY_PATCH_FORBIDDEN_FIELDS,
  LegacyPatchForbids,
} from './journeys/asj-legacy-patch.guard';
import { AssetInventoryService } from './asset-inventory.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateInventoryItemDto,
  UpdateInventoryItemDto,
} from './dto/assets.dto';
import { InventoryListQueryDto } from './dto/inventory-list-query.dto';

/**
 * Inventory items controller backing the portal "/admin/inventory" board.
 *
 * MUST be registered BEFORE AssetsController in AssetsModule so that
 * GET/POST /assets/inventory match here instead of being shadowed by
 * AssetsController's @Get(':id')/@Patch(':id') (ParseUUIDPipe → 400) — same
 * precedent as AssetCategoriesController.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetInventoryController {
  constructor(private readonly inventoryService: AssetInventoryService) {}

  @Get('inventory')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List inventory items' })
  list(
    @Query() query: InventoryListQueryDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.inventoryService.list(req.user.sub, query);
  }

  @Post('inventory')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an inventory item' })
  create(
    @Body() data: CreateInventoryItemDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.inventoryService.create(data, req.user.sub);
  }

  // FR-016: quantity, location, status and value change only via journeys.
  @LegacyPatchForbids(INVENTORY_PATCH_FORBIDDEN_FIELDS)
  @Patch('inventory/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update descriptive inventory item fields' })
  @ApiResponse({ status: 200, description: 'Inventory item updated' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateInventoryItemDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.inventoryService.update(id, data, req.user.sub);
  }

  // FR-016 / O-58-5 (O-48-6): legacy writer disabled until the journey is admitted.
  @UseGuards(AssetJourneyAdmissionGuard)
  @AssetJourneyOperation('legacy.inventory.delete')
  @Delete('inventory/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an inventory item' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.inventoryService.remove(id, req.user.sub);
  }
}
