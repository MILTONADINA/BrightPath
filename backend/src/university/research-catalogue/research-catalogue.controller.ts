import {
  Body,
  Controller,
  Get,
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
import { SchoolDutyFactorGuard } from '../../common/guards/school-duty-factor.guard';
import {
  catalogueActor,
  CatalogueWriteGuard,
} from './research-catalogue-write.guard';
import { ResearchCatalogueService } from './research-catalogue.service';
import {
  ResearchCatalogueChoiceDto,
  ResearchCatalogueActivateDto,
  ResearchCatalogueActivationDto,
  ResearchCatalogueActivationPageDto,
  ResearchCatalogueListQueryDto,
  ResearchCatalogueRevokeDto,
} from './dto/research-catalogue.dto';

const REFUSED =
  'RESEARCH.AUTHORITY.MISSING (not the named approver) or AUTH.IMPERSONATION.DENIED';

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

  @Post('drafts')
  @UseGuards(SchoolDutyFactorGuard, CatalogueWriteGuard)
  @SkipRoles()
  @ApiOperation({
    summary:
      'Draft a school research family version for independent activation',
  })
  @ApiParam({ name: 'organizationId', format: 'uuid' })
  @ProjectedResponse(ResearchCatalogueChoiceDto, { created: true })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: REFUSED })
  @ApiResponse({ status: 409, description: 'Version or intent conflict' })
  draft(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: ResearchCatalogueActivateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.draft(catalogueActor(req), organizationId, dto);
  }

  @Post()
  @UseGuards(SchoolDutyFactorGuard, CatalogueWriteGuard)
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
  @UseGuards(SchoolDutyFactorGuard, CatalogueWriteGuard)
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
