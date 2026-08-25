import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CreatePlanTemplateDto } from './dto/create-plan-template.dto';
import { UpdatePlanTemplateDto } from './dto/update-plan-template.dto';
import { PlanTemplatesService } from './plan-templates.service';

/**
 * Plan Templates Controller
 * Handles plan template CRUD for the pricing page and owner plan builder.
 * plan_templates is a global pricing catalog — mutations are PLATFORM_ADMIN only.
 */
@ApiTags('Plan Templates')
@ApiBearerAuth('supabase-jwt')
@Controller('plan-templates')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class PlanTemplatesController {
  constructor(private readonly service: PlanTemplatesService) {}

  /**
   * Get plan templates (optionally filtered by status).
   * Used by Index.tsx pricing section, UpgradeRequestDialog and owner PlanTemplatesTab.
   */
  @Get()
  @SkipRoles() // Any authenticated user can view plan templates (pricing page)
  @ApiOperation({ summary: 'Get plan templates' })
  @ApiQuery({ name: 'limit', required: false, type: Number, minimum: 1 })
  findAll(
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50,
  ) {
    return this.service.findAll(status, cursor, limit);
  }

  /**
   * Create a new plan template.
   * Used by owner CustomPlanBuilder.
   */
  @Post()
  @ApiOperation({ summary: 'Create a new plan template' })
  @Roles(UserRole.PLATFORM_ADMIN)
  create(@Body() data: CreatePlanTemplateDto) {
    return this.service.create(data);
  }

  /**
   * Update a plan template (also used to archive via status).
   * Used by owner PlanTemplatesTab edit / archive actions.
   */
  @Patch(':id')
  @ApiOperation({ summary: 'Update a plan template' })
  @Roles(UserRole.PLATFORM_ADMIN)
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() data: UpdatePlanTemplateDto,
  ) {
    return this.service.update(id, data);
  }

  /**
   * Duplicate a plan template as a new draft.
   * Used by owner PlanTemplatesTab duplicate action.
   */
  @Post(':id/duplicate')
  @ApiOperation({ summary: 'Duplicate a plan template as a new draft' })
  @Roles(UserRole.PLATFORM_ADMIN)
  duplicate(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.duplicate(id);
  }
}
