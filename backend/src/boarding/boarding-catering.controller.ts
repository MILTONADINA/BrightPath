import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  BadRequestException,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { BoardingCateringService } from './boarding-catering.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateMealPlanDto } from './dto/catering.dto';

/**
 * BoardingCateringController — Catering Dashboard endpoints (R5-03), wired to
 * the meal_plans / kitchen_inventory / food_orders tables. tenant_id is taken
 * from the JWT only.
 */
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingCateringController {
  constructor(private readonly service: BoardingCateringService) {}

  @Get('catering/stats')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Catering dashboard summary stats' })
  @ApiResponse({ status: 200, description: 'Catering stats' })
  getStats(@Req() req: Request) {
    return this.service.getStats(req.user?.tenant_id ?? '');
  }

  @Get('catering/meal-plans')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List planned meals' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Meal plans' })
  listMealPlans(
    @Req() req: Request,
    // DefaultValuePipe(14) covers an absent param; ParseIntPipe 400s a
    // non-numeric value instead of forwarding NaN into the raw SQL LIMIT → 500.
    @Query('limit', new DefaultValuePipe(14), ParseIntPipe) limit: number,
  ) {
    return this.service.listMealPlans(req.user?.tenant_id ?? '', limit);
  }

  @Post('catering/meal-plans')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a planned meal' })
  @ApiResponse({ status: 201, description: 'Meal plan created' })
  createMealPlan(@Body() data: CreateMealPlanDto, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant ID is required');
    return this.service.createMealPlan(tenantId, data);
  }

  @Get('catering/inventory')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List kitchen inventory' })
  @ApiResponse({ status: 200, description: 'Kitchen inventory' })
  listInventory(@Req() req: Request) {
    return this.service.listInventory(req.user?.tenant_id ?? '');
  }

  @Get('catering/dietary-requirements')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Aggregate per-student dietary requirements' })
  @ApiResponse({ status: 200, description: 'Dietary requirement counts' })
  listDietaryRequirements(@Req() req: Request) {
    return this.service.listDietaryRequirements(req.user?.tenant_id ?? '');
  }
}
