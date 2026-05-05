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
  AssetsQueryDto,
} from './dto/assets.dto';

@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  // ========== ASSET CATEGORIES ==========
  @Get('categories')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List asset categories' })
  getCategories(@Request() req: { user: { sub: string } }) {
    return this.assetsService.getCategories(req.user.sub);
  }

  @Post('categories')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an asset category' })
  createCategory(
    @Body() data: CreateAssetCategoryDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.createCategory(
      data as unknown as Prisma.asset_categoriesCreateInput,
      req.user.sub,
    );
  }

  @Patch('categories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an asset category' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  updateCategory(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAssetCategoryDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.updateCategory(
      id,
      data as unknown as Prisma.asset_categoriesUpdateInput,
      req.user.sub,
    );
  }

  @Delete('categories/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an asset category' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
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
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.findOne(id, req.user.sub);
  }

  @Post()
  @Roles(UserRole.ADMIN)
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

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update an asset' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.update(
      id,
      data as unknown as Prisma.assetsUpdateInput,
      req.user.sub,
    );
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an asset' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.remove(id, req.user.sub);
  }
}
