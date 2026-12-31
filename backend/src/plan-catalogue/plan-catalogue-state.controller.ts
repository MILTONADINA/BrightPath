import {
  Controller,
  Get,
  HttpCode,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  PLAN_CATALOGUE_KINDS,
  PlanCatalogueEntryDto,
  PlanCatalogueKind,
  PlanCataloguePageDto,
  PlanCataloguePageQueryDto,
} from './dto/plan-catalogue.dto';
import { PlanCatalogueService } from './plan-catalogue.service';

const Kind = () =>
  Param(
    'kind',
    new ParseEnumPipe(
      Object.fromEntries(PLAN_CATALOGUE_KINDS.map((kind) => [kind, kind])),
    ),
  );

/** PLC-1, PLC-2, PLC-5: list, activate and retire. No edit and no delete. */
@ApiTags('Platform Plan Catalogue')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Platform operator authority required' })
@ApiNotFoundResponse({ description: 'No such entry' })
@ApiParam({ name: 'kind', enum: PLAN_CATALOGUE_KINDS })
@Controller('platform/plan-catalogue/:kind')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
@SkipRoles()
export class PlanCatalogueStateController {
  constructor(private readonly catalogue: PlanCatalogueService) {}

  @Get()
  @ProjectedResponse(PlanCataloguePageDto)
  list(
    @Kind() kind: PlanCatalogueKind,
    @Query() query: PlanCataloguePageQueryDto,
  ): Promise<PlanCataloguePageDto> {
    return this.catalogue.list(kind, query.limit, query.after);
  }

  @Post(':id/activate')
  @HttpCode(200)
  @ProjectedResponse(PlanCatalogueEntryDto)
  activate(
    @Kind() kind: PlanCatalogueKind,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanCatalogueEntryDto> {
    return this.catalogue.setActive(kind, id, true, req.user.sub);
  }

  @Post(':id/retire')
  @HttpCode(200)
  @ProjectedResponse(PlanCatalogueEntryDto)
  retire(
    @Kind() kind: PlanCatalogueKind,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<PlanCatalogueEntryDto> {
    return this.catalogue.setActive(kind, id, false, req.user.sub);
  }
}
