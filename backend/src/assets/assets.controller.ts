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
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateAssetCategoryDto,
  UpdateAssetCategoryDto,
  CreateAssetDto,
  UpdateAssetDto,
  AssignAssetDto,
  TransferAssetsDto,
  AssetsQueryDto,
} from './dto/assets.dto';

@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  // ========== ASSET CATEGORIES ==========
  @ApiOperation({ summary: 'List asset categories' })
  @ApiResponse({ status: 200, description: 'List asset categories' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('categories')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List asset categories' })
  @ApiResponse({ status: 200, description: 'List of categories' })
  getCategories(@Request() req: { user: { sub: string } }) {
    return this.assetsService.getCategories(req.user.sub);
  }

  @Post('categories')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an asset category' })
  @ApiResponse({ status: 201, description: 'Category created' })
  createCategory(
    @Body() data: CreateAssetCategoryDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.createCategory(data as unknown as Prisma.asset_categoriesCreateInput, req.user.sub);
  }

  @Patch('categories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an asset category' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Category updated' })
  updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAssetCategoryDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.updateCategory(id, data as unknown as Prisma.asset_categoriesUpdateInput, req.user.sub);
  }

  @Delete('categories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an asset category' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Category deleted' })
  deleteCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.deleteCategory(id, req.user.sub);
  }

  // ========== ASSETS ==========
  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List assets with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Paginated list of assets' })
  findAll(
    @Request() req: { user: { sub: string } },
    @Query() query: AssetsQueryDto,
  ) {
    const {
      category_id,
      status,
      assigned_to,
      search,
      page = '1',
      limit = '20',
    } = query;
    return this.assetsService.findAll({
      userId: req.user.sub,
      categoryId: category_id,
      status,
      assignedTo: assigned_to,
      search,
      page: parseInt(page),
      limit: Math.min(parseInt(limit), 100),
    });
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get asset by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset details' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: { user: { sub: string } }) {
    return this.assetsService.findOne(id, req.user.sub);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an asset' })
  @ApiResponse({ status: 201, description: 'Asset created' })
  create(
    @Body() data: CreateAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.create(data as unknown as Prisma.assetsCreateInput, req.user.sub);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an asset' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset updated' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.update(id, data as unknown as Prisma.assetsUpdateInput, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an asset' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset deleted' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: { user: { sub: string } }) {
    return this.assetsService.remove(id, req.user.sub);
  }

  // ========== ASSET ASSIGNMENTS ==========
  @Post(':id/assign')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Assign asset to a user' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset assigned' })
  assignAsset(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: AssignAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.assignAsset(id, data, req.user.sub);
  }

  @Post(':id/unassign')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Unassign asset from user' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset unassigned' })
  unassignAsset(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.unassignAsset(id, req.user.sub);
  }

  @Post('transfer')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Transfer assets between users' })
  @ApiResponse({ status: 200, description: 'Assets transferred' })
  transferAssets(
    @Body() data: TransferAssetsDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.transferAssets(data.transfers, req.user.sub);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Get asset statistics' })
  @ApiResponse({ status: 200, description: 'Asset statistics' })
  getStats(@Request() req: { user: { sub: string } }) {
    return this.assetsService.getStats(req.user.sub);
  }
}
