import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  PlanCataloguePageQueryDto,
  PlanInstancePageDto,
} from './dto/plan-catalogue.dto';
import { PlanInstanceReadService } from './plan-instance-read.service';

/** PLC-1, PLC-5: the operator list of one tenant's plan instances. */
@ApiTags('Platform Plan Instances')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@Controller('platform/tenants/:tenantId/plan-instances')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipRoles()
export class PlanInstanceReadController {
  constructor(private readonly instances: PlanInstanceReadService) {}

  @Get()
  @ProjectedResponse(PlanInstancePageDto)
  list(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: PlanCataloguePageQueryDto,
  ): Promise<PlanInstancePageDto> {
    return this.instances.list(tenantId, query.limit, query.after);
  }
}
