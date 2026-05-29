import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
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
} from './dto/assets.dto';

@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetCategoriesController {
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
}
