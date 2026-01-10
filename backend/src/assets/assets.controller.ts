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
} from '@nestjs/common';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Prisma } from '@prisma/client';

@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  // ========== ASSET CATEGORIES ==========
  @Get('categories')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  getCategories(@Request() req: { user: { sub: string } }) {
    return this.assetsService.getCategories(req.user.sub);
  }

  @Post('categories')
  @Roles(UserRole.ADMIN)
  createCategory(
    @Body() data: Prisma.asset_categoriesCreateInput,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.createCategory(data, req.user.sub);
  }

  @Patch('categories/:id')
  @Roles(UserRole.ADMIN)
  updateCategory(
    @Param('id') id: string,
    @Body() data: Prisma.asset_categoriesUpdateInput,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.updateCategory(id, data, req.user.sub);
  }

  @Delete('categories/:id')
  @Roles(UserRole.ADMIN)
  deleteCategory(
    @Param('id') id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.deleteCategory(id, req.user.sub);
  }

  // ========== ASSETS ==========
  @Get()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  findAll(
    @Request() req: { user: { sub: string } },
    @Query()
    query: {
      category_id?: string;
      status?: string;
      assigned_to?: string;
      search?: string;
      page?: string;
      limit?: string;
    },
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
  findOne(@Param('id') id: string, @Request() req: { user: { sub: string } }) {
    return this.assetsService.findOne(id, req.user.sub);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Body() data: Prisma.assetsCreateInput,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.create(data, req.user.sub);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  update(
    @Param('id') id: string,
    @Body() data: Prisma.assetsUpdateInput,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.update(id, data, req.user.sub);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string, @Request() req: { user: { sub: string } }) {
    return this.assetsService.remove(id, req.user.sub);
  }

  // ========== ASSET ASSIGNMENTS ==========
  @Post(':id/assign')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  assignAsset(
    @Param('id') id: string,
    @Body() data: { assigned_to: string; notes?: string },
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.assignAsset(id, data, req.user.sub);
  }

  @Post(':id/unassign')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  unassignAsset(
    @Param('id') id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.unassignAsset(id, req.user.sub);
  }

  @Post('transfer')
  @Roles(UserRole.ADMIN)
  transferAssets(
    @Body()
    data: {
      transfers: Array<{
        asset_id: string;
        to_user: string;
        to_location?: string;
      }>;
    },
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.transferAssets(data.transfers, req.user.sub);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(UserRole.ADMIN)
  getStats(@Request() req: { user: { sub: string } }) {
    return this.assetsService.getStats(req.user.sub);
  }
}
