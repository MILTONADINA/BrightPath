import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  CreatePlanInstanceDto,
  PlanCataloguePageQueryDto,
  PlanInstanceDto,
  PlanInstancePageDto,
} from './dto/plan-catalogue.dto';
import { PlanInstanceService } from './plan-instance.service';

/** PLC-1, PLC-4: an operator drafts or cancels one tenant's plan instance. */
@ApiTags('Platform Plan Instances')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@ApiNotFoundResponse({ description: 'No such tenant, plan or instance' })
@ApiConflictResponse({ description: 'The instance holds other content' })
@Controller('platform/tenants/:tenantId/plan-instances')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipRoles()
export class PlanInstanceController {
  constructor(private readonly instances: PlanInstanceService) {}

  @Post()
  @ApiCreatedResponse({ type: PlanInstanceDto })
  create(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: CreatePlanInstanceDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanInstanceDto> {
    return this.instances.create(tenantId, dto, req.user.sub);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOkResponse({ type: PlanInstanceDto })
  cancel(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanInstanceDto> {
    return this.instances.cancel(tenantId, id, req.user.sub);
  }

  @Get()
  @ApiOkResponse({ type: PlanInstancePageDto })
  list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: PlanCataloguePageQueryDto,
  ): Promise<PlanInstancePageDto> {
    return this.instances.list(tenantId, query.limit, query.after);
  }
}
