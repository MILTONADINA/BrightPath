import { Prisma } from '@prisma/client';
import { Controller, Get, Post, Body, Query, UseGuards, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreatePlanTemplateDto } from './dto/create-plan-template.dto';


/**
 * Plan Templates Controller
 * Handles plan template CRUD for the pricing page and owner plan builder.
 */
@ApiTags('Plan Templates')
@ApiBearerAuth('supabase-jwt')
@Controller('plan-templates')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard)
export class PlanTemplatesController {
  private readonly logger = new Logger(PlanTemplatesController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get active plan templates.
   * Used by Index.tsx pricing section and UpgradeRequestDialog.
   */
  @ApiOperation({ summary: 'List plan templates' })
  @ApiResponse({ status: 200, description: 'List plan templates' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get()
  @SkipRoles() // Any authenticated user can view plan templates (pricing page)
  @ApiOperation({ summary: 'Get active plan templates' })
  async findAll(@Query('status') status?: string) {
    try {
      const where: Record<string, unknown> = {};
      if (status) where.status = status;

      const templates = await this.prisma.plan_templates.findMany({
        where,
        orderBy: { created_at: 'asc' },
      });
      return templates;
    } catch (error) {
      this.logger.error('findAll failed', error instanceof Error ? error.message : error);
      return [];
    }
  }

  /**
   * Create a new plan template.
   * Used by owner CustomPlanBuilder.
   */
  @Post()
  @ApiOperation({ summary: 'Create a new plan template' })
  @Roles(UserRole.OWNER, UserRole.PLATFORM_ADMIN)
  async create(
    @CurrentUser() user: { userId: string },
    @Body() data: CreatePlanTemplateDto,
  ) {
    try {
      const template = await this.prisma.plan_templates.create({
        data: {
          name: data.name,
          version: data.version || 1,
          status: data.status || 'draft',
          features: (data.features || {}) as Prisma.InputJsonValue,
          parameters: (data.parameters || {}) as Prisma.InputJsonValue,
          pricing: (data.pricing || {}) as Prisma.InputJsonValue,
        },
      });
      return template;
    } catch (error) {
      return {
        error: 'Failed to create plan template',
        details: String(error),
      };
    }
  }
}
