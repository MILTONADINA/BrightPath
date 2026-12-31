import {
  Body,
  CanActivate,
  Controller,
  ExecutionContext,
  ForbiddenException,
  Get,
  Injectable,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { refuseResearchImpersonation } from '../research-impersonation.helper';
import { ResearchCatalogueApproverPort } from './research-catalogue-approver.port';
import {
  requireCatalogueApprover,
  type CatalogueActor,
} from './research-catalogue.helper';
import { ResearchCatalogueService } from './research-catalogue.service';
import {
  ResearchCatalogueActivateDto,
  ResearchCatalogueActivationDto,
  ResearchCatalogueActivationPageDto,
  ResearchCatalogueListQueryDto,
  ResearchCatalogueRevokeDto,
} from './dto/research-catalogue.dto';

const REFUSED =
  'RESEARCH.AUTHORITY.MISSING (not the named approver) or AUTH.IMPERSONATION.DENIED';

/** Who is asking; refused before any read while impersonating (FR-025). */
function catalogueActor(req: RoleScopedRequest): CatalogueActor {
  refuseResearchImpersonation(req, 'research_route');
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId) {
    throw new ForbiddenException('University authorization context is missing');
  }
  return { tenantId, userId };
}

/** A cached POST bypasses the handler, but never this nomination check. */
@Injectable()
export class CatalogueWriteGuard implements CanActivate {
  constructor(private readonly approver: ResearchCatalogueApproverPort) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<RoleScopedRequest>();
    const actor = catalogueActor(req);
    const organizationId = await new ParseUUIDPipe().transform(
      req.params?.organizationId ?? '',
      { type: 'param' },
    );
    await requireCatalogueApprover(this.approver, { ...actor, organizationId });
    return true;
  }
}

/**
 * Feature 77 FR-025 to FR-028. The routes read no role: the school-named
 * research catalogue approver, checked in the service, is the authority.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research-catalogue/:organizationId/activations')
@UseGuards(SupabaseGuard, RolesGuard)
export class ResearchCatalogueController {
  constructor(private readonly service: ResearchCatalogueService) {}

  @Get()
  @SkipRoles()
  @ApiOperation({ summary: 'Research family activation history of a school' })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ProjectedResponse(ResearchCatalogueActivationPageDto)
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: REFUSED })
  @ApiResponse({ status: 404, description: 'Page cursor not found' })
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: ResearchCatalogueListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.list(catalogueActor(req), organizationId, query);
  }

  @Post()
  @UseGuards(CatalogueWriteGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Activate a research family for a school' })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ProjectedResponse(ResearchCatalogueActivationDto, { created: true })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: REFUSED })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.VERSION.CONFLICT or RESEARCH.INTENT.CONFLICT',
  })
  activate(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: ResearchCatalogueActivateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.activate(catalogueActor(req), organizationId, dto);
  }

  @Post(':activationId/revoke')
  @UseGuards(CatalogueWriteGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Revoke an activation by appending a revocation' })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ApiParam({ name: 'activationId', format: 'uuid' })
  @ProjectedResponse(ResearchCatalogueActivationDto, { created: true })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: REFUSED })
  @ApiResponse({ status: 404, description: 'Activation not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.VERSION.CONFLICT or RESEARCH.INTENT.CONFLICT',
  })
  revoke(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Param('activationId', ParseUUIDPipe) activationId: string,
    @Body() dto: ResearchCatalogueRevokeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.revoke(
      catalogueActor(req),
      organizationId,
      activationId,
      dto,
    );
  }
}
