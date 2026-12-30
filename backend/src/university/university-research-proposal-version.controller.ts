import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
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
import { UniversityResearchProposalVersionService } from './university-research-proposal-version.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateProposalVersionDto,
  ListProposalVersionsQueryDto,
} from './dto/university-research-proposal-version.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { PANEL_ROLES } from './university-research-review.controller';
import {
  UniversityResearchProposalVersionPageView,
  UniversityResearchProposalVersionView,
} from './dto/university-research-examination-response.dto';

/**
 * UniversityResearchProposalVersionController - FR-003 / US-77.2. Immutable
 * proposal versions: append a version, list them and read one exact version
 * (superseded versions stay readable). Routes are relative to /api/v1.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchProposalVersionController {
  constructor(
    private readonly service: UniversityResearchProposalVersionService,
  ) {}

  @Post(':id/proposal-versions')
  @Roles(...PANEL_ROLES)
  @ApiOperation({
    summary:
      'Append an immutable proposal version (the assigned supervisor or a live panel member only)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchProposalVersionView,
    description: 'Proposal version appended',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or RESEARCH.PROPOSAL.INVALID',
  })
  @ApiResponse({ status: 403, description: 'RESEARCH.AUTHORITY.MISSING' })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.VERSION.CONFLICT or RESEARCH.INTENT.CONFLICT',
  })
  createVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateProposalVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.appendVersion(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get(':id/proposal-versions')
  @Roles(...PANEL_ROLES)
  @ApiOperation({ summary: 'List proposal versions (paginated, max 100)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: UniversityResearchProposalVersionPageView,
    description: 'Proposal versions in order',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  listVersions(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListProposalVersionsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.listVersions(
      universityAuthorizationContext(req),
      id,
      query,
    );
  }

  @Get(':id/proposal-versions/:version')
  @Roles(...PANEL_ROLES)
  @ApiOperation({
    summary: 'Read one exact proposal version, including superseded versions',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'version', type: 'integer', example: 1 })
  @ApiResponse({
    status: 200,
    type: UniversityResearchProposalVersionView,
    description: 'The proposal version',
  })
  @ApiResponse({
    status: 404,
    description: 'Research project or proposal version not found',
  })
  getVersion(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('version', ParseIntPipe) version: number,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.getVersion(
      universityAuthorizationContext(req),
      id,
      version,
    );
  }
}
