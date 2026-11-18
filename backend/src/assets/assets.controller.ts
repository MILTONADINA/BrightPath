import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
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
  ASSET_PATCH_FORBIDDEN_FIELDS,
  LegacyPatchForbids,
} from './journeys/asj-legacy-patch.guard';
import { Prisma } from '@prisma/client';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  CreateAssetDto,
  UpdateAssetDto,
  AssetsQueryDto,
} from './dto/assets.dto';
import { ASSET_ADMIN_ROLES, ASSET_READ_ROLES } from './assets-policy.roles';

@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  // ========== ASSETS ==========
  @Get()
  @Roles(...ASSET_READ_ROLES)
  @ApiOperation({ summary: 'List assets with filters and pagination' })
  async findAll(
    @Request() req: { user: { sub: string } },
    @Query() query: AssetsQueryDto,
  ) {
    const {
      category_id,
      status,
      assigned_to,
      search,
      page = 1,
      limit = 20,
    } = query;
    // page/limit are validated bounded ints by AssetsQueryDto (F-021); the
    // @Max(100) makes the previous Math.min clamp unnecessary.
    const result = await this.assetsService.findAll({
      userId: req.user.sub,
      categoryId: category_id,
      status,
      assignedTo: assigned_to,
      search,
      page,
      limit,
    });
    // F-043: single envelope (bare-array data + envelope-level meta) — the
    // ResponseInterceptor passes through `success`-bearing objects, so this
    // avoids the data.data.data double-nesting the portal had to special-case.
    return { success: true, data: result.data, meta: result.meta };
  }

  @Get(':id')
  @Roles(...ASSET_READ_ROLES)
  @ApiOperation({ summary: 'Get asset by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.findOne(id, req.user.sub);
  }

  @Post()
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Create an asset' })
  create(
    @Body() data: CreateAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.create(
      data as unknown as Prisma.assetsCreateInput,
      req.user.sub,
    );
  }

  // FR-016: custody, location, status and value change only via journeys.
  @LegacyPatchForbids(ASSET_PATCH_FORBIDDEN_FIELDS)
  @Patch(':id')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Update descriptive asset fields' })
  @ApiResponse({ status: 200, description: 'Asset updated' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.update(id, data, req.user.sub);
  }

  // FR-016 / O-58-5 (O-48-6): legacy writer disabled until the journey is admitted.
  @UseGuards(AssetJourneyAdmissionGuard)
  @AssetJourneyOperation('legacy.asset.delete')
  @Delete(':id')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Delete an asset' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.remove(id, req.user.sub);
  }
}
