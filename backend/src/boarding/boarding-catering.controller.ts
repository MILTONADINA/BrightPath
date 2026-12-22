import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Req,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import { BoardingApiController } from './boarding-api-controller.decorator';
import { ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { BoardingCateringService } from './boarding-catering.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CreateMealPlanDto } from './dto/catering.dto';
import { CATERING_MANAGE_ROLES, CATERING_READ_ROLES } from './catering.access';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { BoardingDietaryProjectionUnavailableGuard } from './boarding-owner-boundary.guard';

/**
 * BoardingCateringController — Catering Dashboard endpoints (R5-03), wired to
 * the meal_plans / kitchen_inventory / food_orders tables. tenant_id is taken
 * from the JWT only.
 */
@BoardingApiController()
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingCateringController {
  constructor(private readonly service: BoardingCateringService) {}

  @Get('catering/stats')
  @Roles(...CATERING_READ_ROLES)
  @ApiOperation({ summary: 'Catering dashboard summary stats' })
  @ApiResponse({ status: 200, description: 'Catering stats' })
  getStats(@Req() req: BoardingRequest) {
    return this.service.getStats(
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }

  @Get('catering/meal-plans')
  @Roles(...CATERING_READ_ROLES)
  @ApiOperation({ summary: 'List planned meals' })
  @ApiQuery({ name: 'limit', required: false })
  @ApiResponse({ status: 200, description: 'Meal plans' })
  listMealPlans(
    @Req() req: BoardingRequest,
    // DefaultValuePipe(14) covers an absent param; ParseIntPipe 400s a
    // non-numeric value instead of forwarding NaN into the raw SQL LIMIT → 500.
    @Query('limit', new DefaultValuePipe(14), ParseIntPipe) limit: number,
  ) {
    return this.service.listMealPlans(
      requireTenantId(req.user?.tenant_id),
      limit,
      boardingRequestScope(req),
    );
  }

  @Post('catering/meal-plans')
  @Roles(...CATERING_MANAGE_ROLES)
  @ApiOperation({ summary: 'Create a planned meal' })
  @ApiResponse({ status: 201, description: 'Meal plan created' })
  createMealPlan(@Body() data: CreateMealPlanDto, @Req() req: BoardingRequest) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.service.createMealPlan(
      tenantId,
      data,
      boardingRequestScope(req),
    );
  }

  @Get('catering/inventory')
  @Roles(...CATERING_READ_ROLES)
  @ApiOperation({ summary: 'List kitchen inventory' })
  @ApiResponse({ status: 200, description: 'Kitchen inventory' })
  listInventory(@Req() req: BoardingRequest) {
    return this.service.listInventory(
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }

  @Get('catering/dietary-requirements')
  @UseGuards(BoardingDietaryProjectionUnavailableGuard)
  @Roles(...CATERING_READ_ROLES)
  @ApiOperation({ summary: 'Aggregate per-student dietary requirements' })
  @ApiResponse({ status: 200, description: 'Dietary requirement counts' })
  listDietaryRequirements(@Req() req: BoardingRequest) {
    return this.service.listDietaryRequirements(
      requireTenantId(req.user?.tenant_id),
      boardingRequestScope(req),
    );
  }
}
